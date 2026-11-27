-- ecommerce_V2__operations.sql
-- Sunfyre Platform - ecommerce JAR schema, migration 2
--
-- Purpose
--   V1 gives a strong item/variant/lot/serial/ledger core. V2 adds the
--   operational layer the apparel inventory guide shows every high-variant
--   retailer needs, but modelled sector-neutrally so the same tables serve
--   fashion, electronics, beauty, grocery, parts, digital, etc.:
--
--     README pain point                  -> sector-neutral V2 answer
--     ---------------------------------  -------------------------------------
--     Matrix inventory (size x colour)   -> attribute_sets + item_variant_axes
--                                           + variant_signature uniqueness
--     Seasonality / micro-trends         -> collections (SEASON/CAMPAIGN/...)
--                                           + item lifecycle dates
--     Returns, bracketing, reverse       -> return_orders / return_order_lines
--       logistics, restock speed            with reason + disposition + timestamps
--     Multi-supplier sourcing            -> vendors + item_vendors (priority, MOQ)
--     Per-variant reorder logic          -> inventory_policies (item/variant/location)
--     ABC analysis                       -> item_classifications
--     Demand forecasting                 -> item_sales_daily + demand_forecasts
--     Cycle counts                       -> stock_counts / stock_count_lines
--     FIFO / dead stock                  -> inventory_cost_layers, inventory_by_bin
--                                           (first_received_at), dead_stock()
--     Omnichannel stock accuracy         -> sales_channels + stock_reservations
--     Warehouse slotting                 -> location_bins (zone, pick_sequence)
--
--   Conventions kept from V1: schema ecommerce, BIGSERIAL surrogate PKs,
--   created_at/changed_at audit columns, no expression PKs (unique indexes
--   with COALESCE are used for nullable-variant keys), enums only for
--   stateful lifecycles, VARCHAR + COMMENT for slow-growing code lists.
--
--   Numbering and audit seeds in this file use the CURRENT platform
--   contracts (number_series header + number_series_line; audit_config with
--   audit_creates/updates/deletes/excluded_fields) and also re-seed the V1
--   entities that were written against the old shapes. See the notes in
--   sections 15 and 16.

-- 0. ENUMS

CREATE TYPE ecommerce.abc_class AS ENUM ('A','B','C','UNCLASSIFIED');
-- Generated: ke.sunfyre.db.jooq.ecommerce.enums.AbcClass

CREATE TYPE ecommerce.collection_type AS ENUM
    ('SEASON','CAMPAIGN','RANGE','EVENT','CLEARANCE');
-- Generated: CollectionType

CREATE TYPE ecommerce.po_status AS ENUM
    ('DRAFT','SENT','PARTIAL','RECEIVED','CLOSED','CANCELLED');
-- Generated: PoStatus

CREATE TYPE ecommerce.transfer_status AS ENUM
    ('DRAFT','SHIPPED','PARTIAL','RECEIVED','CANCELLED');
-- Generated: TransferStatus

CREATE TYPE ecommerce.reservation_status AS ENUM
    ('ACTIVE','FULFILLED','RELEASED','EXPIRED');
-- Generated: ReservationStatus

CREATE TYPE ecommerce.return_status AS ENUM
    ('REQUESTED','APPROVED','IN_TRANSIT','RECEIVED','INSPECTING',
     'COMPLETED','REJECTED','CANCELLED');
-- Generated: ReturnStatus

CREATE TYPE ecommerce.return_resolution AS ENUM
    ('REFUND','EXCHANGE','STORE_CREDIT');
-- Generated: ReturnResolution

CREATE TYPE ecommerce.return_disposition AS ENUM
    ('PENDING','RESTOCK','REFURBISH','MARKDOWN','VENDOR_RETURN','SCRAP','DONATE');
-- Generated: ReturnDisposition

CREATE TYPE ecommerce.count_type AS ENUM ('CYCLE','FULL','SPOT');
-- Generated: CountType

CREATE TYPE ecommerce.count_status AS ENUM
    ('OPEN','COUNTING','REVIEW','POSTED','CANCELLED');
-- Generated: CountStatus

-- 1. ATTRIBUTE SETS  (the multi-sector engine)
--    An attribute set is a reusable template: "APPAREL" = size + colour +
--    material, "ELECTRONICS" = model + storage + colour, "BEAUTY" = volume +
--    scent. A category points at a set; items inherit it (or override).
--    is_variant_axis stays on attribute_definitions (V1); the set only says
--    which attributes apply and which are mandatory.

CREATE TABLE ecommerce.attribute_sets (
    attribute_set_id    BIGSERIAL       PRIMARY KEY,
    code                VARCHAR(40)     NOT NULL UNIQUE,
    name                VARCHAR(120)    NOT NULL,
    description         TEXT,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_by          BIGINT          REFERENCES platform.users(user_id),
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);

CREATE TABLE ecommerce.attribute_set_members (
    attribute_set_id    BIGINT          NOT NULL
                        REFERENCES ecommerce.attribute_sets(attribute_set_id) ON DELETE CASCADE,
    attribute_id        BIGINT          NOT NULL
                        REFERENCES ecommerce.attribute_definitions(attribute_id),
    is_required         BOOLEAN         NOT NULL DEFAULT FALSE,
    sort_order          INT             NOT NULL DEFAULT 0,
    PRIMARY KEY (attribute_set_id, attribute_id)
);

ALTER TABLE ecommerce.item_categories
    ADD COLUMN attribute_set_id BIGINT REFERENCES ecommerce.attribute_sets(attribute_set_id);
COMMENT ON COLUMN ecommerce.item_categories.attribute_set_id IS
    'Default attribute template for items in this category. Children inherit
     from the nearest ancestor with a value (resolved by handler via path).';

-- Which variant axes a given item actually uses, in display order
-- (e.g. 5 colours x 6 sizes: COLOR sort 1, SIZE sort 2). Variants for the
-- item must supply exactly these axes.
CREATE TABLE ecommerce.item_variant_axes (
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    attribute_id        BIGINT          NOT NULL
                        REFERENCES ecommerce.attribute_definitions(attribute_id),
    sort_order          INT             NOT NULL DEFAULT 0,
    PRIMARY KEY (item_id, attribute_id)
);
COMMENT ON TABLE ecommerce.item_variant_axes IS
    'Defines the matrix for an item. Handler generates the cross product of
     active attribute_values per axis into item_variants. Only attributes
     with attribute_definitions.is_variant_axis = TRUE are valid here.';

-- 2. ITEM / VARIANT ADDITIONS

CREATE TABLE ecommerce.size_charts (
    size_chart_id       BIGSERIAL       PRIMARY KEY,
    code                VARCHAR(40)     NOT NULL UNIQUE,
    name                VARCHAR(120)    NOT NULL,
    measurement_unit    VARCHAR(10)     NOT NULL DEFAULT 'CM',
    chart               JSONB           NOT NULL DEFAULT '{}',
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON TABLE ecommerce.size_charts IS
    'Fit / dimension guide. Sector-neutral: apparel sizing, shoe fit, ring
     sizes, mattress dimensions, pipe diameters. chart is free-form JSONB
     rendered by the storefront.';

ALTER TABLE ecommerce.items
    ADD COLUMN attribute_set_id     BIGINT REFERENCES ecommerce.attribute_sets(attribute_set_id),
    ADD COLUMN size_chart_id        BIGINT REFERENCES ecommerce.size_charts(size_chart_id),
    ADD COLUMN country_of_origin    CHAR(2),
    ADD COLUMN hs_code              VARCHAR(20),
    ADD COLUMN is_returnable        BOOLEAN        NOT NULL DEFAULT TRUE,
    ADD COLUMN return_window_days   INT,
    ADD COLUMN min_order_qty        NUMERIC(12,4),
    ADD COLUMN max_stock_qty        NUMERIC(12,4),
    ADD COLUMN launch_date          DATE,
    ADD COLUMN end_of_life_date     DATE,
    ADD COLUMN specifications       JSONB          NOT NULL DEFAULT '{}';
COMMENT ON COLUMN ecommerce.items.specifications IS
    'Overflow for sector-specific facts that are not worth a defined
     attribute (composition {"cotton":80,"elastane":20}, voltage, ingredients).
     Anything filterable or variant-driving belongs in attribute_definitions.';
COMMENT ON COLUMN ecommerce.items.return_window_days IS
    'NULL = use the company default. Non-returnable goods (hygiene, perishables,
     digital) set is_returnable = FALSE.';

ALTER TABLE ecommerce.item_variants
    ADD COLUMN variant_signature VARCHAR(200),
    ADD COLUMN weight_kg         NUMERIC(12,4);
COMMENT ON COLUMN ecommerce.item_variants.variant_signature IS
    'Canonical key of the axis combination, built by handler from the sorted
     "attributeId:valueId" pairs joined by "|". Prevents two variants for the
     same item with the same size/colour combination.';
CREATE UNIQUE INDEX uq_ecom_variant_signature
    ON ecommerce.item_variants (item_id, variant_signature)
    WHERE variant_signature IS NOT NULL;

-- Several barcodes per variant (retail EAN, supplier code, warehouse label,
-- RFID EPC for fast cycle counts).
CREATE TABLE ecommerce.item_barcodes (
    barcode_id          BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id) ON DELETE CASCADE,
    barcode             VARCHAR(80)     NOT NULL UNIQUE,
    barcode_type        VARCHAR(20)     NOT NULL DEFAULT 'EAN13',
    uom                 VARCHAR(20)     REFERENCES ecommerce.units_of_measure(uom_code),
    is_primary          BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON COLUMN ecommerce.item_barcodes.barcode_type IS
    'EAN13 | UPC | GTIN14 | CODE128 | QR | RFID_EPC | SUPPLIER';
CREATE INDEX idx_ecom_barcodes_item ON ecommerce.item_barcodes(item_id, variant_id);

-- 3. COLLECTIONS (seasons, campaigns, ranges)

CREATE TABLE ecommerce.collections (
    collection_id       BIGSERIAL       PRIMARY KEY,
    code                VARCHAR(40)     NOT NULL UNIQUE,
    name                VARCHAR(120)    NOT NULL,
    collection_type     ecommerce.collection_type NOT NULL DEFAULT 'SEASON',
    starts_on           DATE,
    ends_on             DATE,
    description         TEXT,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_by          BIGINT          REFERENCES platform.users(user_id),
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON TABLE ecommerce.collections IS
    'Time-boxed merchandising group: fashion season (AW26), Black Friday,
     Back-to-School, Ramadan range, clearance. An item can sit in many.';

CREATE TABLE ecommerce.item_collections (
    collection_id       BIGINT          NOT NULL
                        REFERENCES ecommerce.collections(collection_id) ON DELETE CASCADE,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    sort_order          INT             NOT NULL DEFAULT 0,
    PRIMARY KEY (collection_id, item_id)
);
CREATE INDEX idx_ecom_item_collections_item ON ecommerce.item_collections(item_id);

-- 4. VENDORS AND MULTI-SOURCING
--    Resolves the "FK to ecommerce.vendors (V2)" placeholders in V1.
--    user_id follows the same optional-link pattern as employees/customers.

CREATE TABLE ecommerce.vendors (
    vendor_id               BIGSERIAL       PRIMARY KEY,
    vendor_no               VARCHAR(30)     NOT NULL UNIQUE,   -- series VEN_NO
    user_id                 BIGINT          REFERENCES platform.users(user_id),
    name                    VARCHAR(200)    NOT NULL,
    contact_name            VARCHAR(120),
    email                   VARCHAR(200),
    phone                   VARCHAR(40),
    address_line1           VARCHAR(200),
    address_line2           VARCHAR(200),
    city                    VARCHAR(100),
    country_code            CHAR(2),
    tax_id                  VARCHAR(60),
    currency_code           CHAR(3)         NOT NULL DEFAULT 'KES',
    payment_terms_days      INT             NOT NULL DEFAULT 30,
    default_lead_time_days  INT,
    is_drop_shipper         BOOLEAN         NOT NULL DEFAULT FALSE,
    is_active               BOOLEAN         NOT NULL DEFAULT TRUE,
    notes                   TEXT,
    created_by              BIGINT          REFERENCES platform.users(user_id),
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT now(),
    changed_by              BIGINT          REFERENCES platform.users(user_id),
    changed_at              TIMESTAMPTZ
);

ALTER TABLE ecommerce.items
    ADD CONSTRAINT fk_items_default_vendor
    FOREIGN KEY (default_vendor_id) REFERENCES ecommerce.vendors(vendor_id);
ALTER TABLE ecommerce.item_lots
    ADD CONSTRAINT fk_item_lots_vendor
    FOREIGN KEY (vendor_id) REFERENCES ecommerce.vendors(vendor_id);

-- Several sources per item/variant, ranked. Priority 1 = first choice; the
-- replenishment job falls through to the next when a vendor cannot deliver.
CREATE TABLE ecommerce.item_vendors (
    item_vendor_id      BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id) ON DELETE CASCADE,
    vendor_id           BIGINT          NOT NULL
                        REFERENCES ecommerce.vendors(vendor_id),
    vendor_item_no      VARCHAR(50),
    priority            SMALLINT        NOT NULL DEFAULT 1,
    unit_cost           NUMERIC(18,4)   NOT NULL DEFAULT 0,
    currency_code       CHAR(3)         NOT NULL DEFAULT 'KES',
    min_order_qty       NUMERIC(12,4)   NOT NULL DEFAULT 1,
    order_multiple      NUMERIC(12,4)   NOT NULL DEFAULT 1,
    lead_time_days      INT,
    country_of_origin   CHAR(2),
    valid_from          DATE,
    valid_to            DATE,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_ecom_item_vendors
    ON ecommerce.item_vendors (item_id, COALESCE(variant_id, -1), vendor_id);
CREATE INDEX idx_ecom_item_vendors_vendor ON ecommerce.item_vendors(vendor_id);

-- 5. WAREHOUSE BINS (slotting, FIFO picking)

CREATE TABLE ecommerce.location_bins (
    bin_id              BIGSERIAL       PRIMARY KEY,
    location_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id) ON DELETE CASCADE,
    bin_code            VARCHAR(30)     NOT NULL,
    zone                VARCHAR(30),
    aisle               VARCHAR(10),
    bin_type            VARCHAR(20)     NOT NULL DEFAULT 'PICK',
    pick_sequence       INT             NOT NULL DEFAULT 0,
    abc_class           ecommerce.abc_class NOT NULL DEFAULT 'UNCLASSIFIED',
    max_qty             NUMERIC(12,4),
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now(),
    UNIQUE (location_id, bin_code)
);
COMMENT ON COLUMN ecommerce.location_bins.bin_type IS
    'PICK | BULK | RETURNS | QUARANTINE | STAGING | DAMAGED';
COMMENT ON COLUMN ecommerce.location_bins.pick_sequence IS
    'Walk order for pick lists. Lower = earlier. abc_class marks which bins
     sit nearest packing for A items.';

CREATE TABLE ecommerce.inventory_by_bin (
    inventory_bin_id    BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id),
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    lot_id              BIGINT          REFERENCES ecommerce.item_lots(lot_id),
    location_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    bin_id              BIGINT          NOT NULL
                        REFERENCES ecommerce.location_bins(bin_id),
    qty_on_hand         NUMERIC(12,4)   NOT NULL DEFAULT 0,
    first_received_at   TIMESTAMPTZ     NOT NULL DEFAULT now(),
    last_counted_at     TIMESTAMPTZ,
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_ecom_inv_bin
    ON ecommerce.inventory_by_bin (bin_id, item_id, COALESCE(variant_id, -1), COALESCE(lot_id, -1));
CREATE INDEX idx_ecom_inv_bin_item
    ON ecommerce.inventory_by_bin (item_id, location_id, first_received_at)
    WHERE qty_on_hand > 0;
COMMENT ON TABLE ecommerce.inventory_by_bin IS
    'Bin-level balance. Sum per (item, variant, location) must equal
     inventory_by_location.qty_on_hand. first_received_at orders FIFO picks.';

-- 6. INVENTORY POLICIES (reorder logic below item level)
--    Resolution order, most specific wins:
--      variant+location > variant > item+location > item
--    Falls back to items.reorder_point / reorder_qty / safety_stock_qty.

CREATE TABLE ecommerce.inventory_policies (
    policy_id           BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id) ON DELETE CASCADE,
    location_id         BIGINT          REFERENCES ecommerce.locations(location_id) ON DELETE CASCADE,
    reorder_point       NUMERIC(12,4),
    reorder_qty         NUMERIC(12,4),
    safety_stock_qty    NUMERIC(12,4),
    max_stock_qty       NUMERIC(12,4),
    lead_time_days      INT,
    review_cycle_days   INT,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_by          BIGINT          REFERENCES platform.users(user_id),
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now(),
    changed_at          TIMESTAMPTZ
);
CREATE UNIQUE INDEX uq_ecom_inventory_policies
    ON ecommerce.inventory_policies
       (item_id, COALESCE(variant_id, -1), COALESCE(location_id, -1));

-- 7. SALES CHANNELS AND RESERVATIONS (omnichannel accuracy)

CREATE TABLE ecommerce.sales_channels (
    channel_id          BIGSERIAL       PRIMARY KEY,
    code                VARCHAR(20)     NOT NULL UNIQUE,
    name                VARCHAR(120)    NOT NULL,
    channel_type        VARCHAR(20)     NOT NULL DEFAULT 'WEB',
    default_location_id BIGINT          REFERENCES ecommerce.locations(location_id),
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON COLUMN ecommerce.sales_channels.channel_type IS
    'WEB | POS | MOBILE | MARKETPLACE | SOCIAL | WHOLESALE | PHONE';

ALTER TABLE ecommerce.sales_orders
    ADD COLUMN channel_id BIGINT REFERENCES ecommerce.sales_channels(channel_id);
ALTER TABLE ecommerce.sales_order_lines
    ADD COLUMN qty_returned NUMERIC(12,4) NOT NULL DEFAULT 0;
COMMENT ON COLUMN ecommerce.sales_order_lines.qty_returned IS
    'Maintained when return_order_lines complete. Drives per-variant return rate.';

CREATE TABLE ecommerce.stock_reservations (
    reservation_id      BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id),
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    location_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    channel_id          BIGINT          REFERENCES ecommerce.sales_channels(channel_id),
    order_line_id       BIGINT          REFERENCES ecommerce.sales_order_lines(line_id) ON DELETE CASCADE,
    cart_ref            VARCHAR(80),
    qty                 NUMERIC(12,4)   NOT NULL CHECK (qty > 0),
    status              ecommerce.reservation_status NOT NULL DEFAULT 'ACTIVE',
    expires_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now(),
    released_at         TIMESTAMPTZ
);
COMMENT ON TABLE ecommerce.stock_reservations IS
    'Soft holds (cart, unpaid order, click-and-collect). Handler keeps
     inventory_by_location.qty_reserved = SUM(qty) of ACTIVE rows; an
     expiry task releases stale holds.';
CREATE INDEX idx_ecom_reservations_active
    ON ecommerce.stock_reservations (item_id, location_id, COALESCE(variant_id, -1))
    WHERE status = 'ACTIVE';
CREATE INDEX idx_ecom_reservations_expiry
    ON ecommerce.stock_reservations (expires_at)
    WHERE status = 'ACTIVE' AND expires_at IS NOT NULL;

-- 8. PROCUREMENT AND TRANSFERS

CREATE TABLE ecommerce.purchase_orders (
    po_id               BIGSERIAL       PRIMARY KEY,
    po_no               VARCHAR(30)     NOT NULL UNIQUE,   -- series PO_NO
    vendor_id           BIGINT          NOT NULL
                        REFERENCES ecommerce.vendors(vendor_id),
    location_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    status              ecommerce.po_status NOT NULL DEFAULT 'DRAFT',
    order_date          DATE            NOT NULL DEFAULT CURRENT_DATE,
    expected_date       DATE,
    currency_code       CHAR(3)         NOT NULL DEFAULT 'KES',
    subtotal            NUMERIC(18,4)   NOT NULL DEFAULT 0,
    tax_amount          NUMERIC(18,4)   NOT NULL DEFAULT 0,
    total_amount        NUMERIC(18,4)   NOT NULL DEFAULT 0,
    collection_id       BIGINT          REFERENCES ecommerce.collections(collection_id),
    dimension_value_id  BIGINT          REFERENCES platform.dimension_values(dimension_value_id),
    approval_request_id BIGINT          REFERENCES platform.approval_requests(request_id),
    notes               TEXT,
    created_by          BIGINT          REFERENCES platform.users(user_id),
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now(),
    changed_by          BIGINT          REFERENCES platform.users(user_id),
    changed_at          TIMESTAMPTZ
);

CREATE TABLE ecommerce.purchase_order_lines (
    po_line_id          BIGSERIAL       PRIMARY KEY,
    po_id               BIGINT          NOT NULL
                        REFERENCES ecommerce.purchase_orders(po_id) ON DELETE CASCADE,
    line_no             INT             NOT NULL,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id),
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    vendor_item_no      VARCHAR(50),
    qty_ordered         NUMERIC(12,4)   NOT NULL CHECK (qty_ordered > 0),
    qty_received        NUMERIC(12,4)   NOT NULL DEFAULT 0,
    uom                 VARCHAR(20)     NOT NULL DEFAULT 'EA'
                        REFERENCES ecommerce.units_of_measure(uom_code),
    unit_cost           NUMERIC(18,4)   NOT NULL,
    line_amount         NUMERIC(18,4)   NOT NULL,
    expected_date       DATE,
    UNIQUE (po_id, line_no)
);
COMMENT ON TABLE ecommerce.purchase_order_lines IS
    'Receiving posts a PURCHASE ledger entry (document_type = PO,
     document_no = po_no, document_line_no = line_no), a cost layer, and
     increments qty_received. Open qty = qty_ordered - qty_received feeds
     the reorder view as inbound supply.';
CREATE INDEX idx_ecom_po_vendor ON ecommerce.purchase_orders(vendor_id, status);
CREATE INDEX idx_ecom_po_lines_item ON ecommerce.purchase_order_lines(item_id);

CREATE TABLE ecommerce.transfer_orders (
    transfer_id         BIGSERIAL       PRIMARY KEY,
    transfer_no         VARCHAR(30)     NOT NULL UNIQUE,   -- series TO_NO
    from_location_id    BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    to_location_id      BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    status              ecommerce.transfer_status NOT NULL DEFAULT 'DRAFT',
    shipped_at          TIMESTAMPTZ,
    received_at         TIMESTAMPTZ,
    notes               TEXT,
    created_by          BIGINT          REFERENCES platform.users(user_id),
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now(),
    CONSTRAINT chk_transfer_locations CHECK (from_location_id <> to_location_id)
);

CREATE TABLE ecommerce.transfer_order_lines (
    transfer_line_id    BIGSERIAL       PRIMARY KEY,
    transfer_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.transfer_orders(transfer_id) ON DELETE CASCADE,
    line_no             INT             NOT NULL,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id),
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    lot_id              BIGINT          REFERENCES ecommerce.item_lots(lot_id),
    qty_shipped         NUMERIC(12,4)   NOT NULL CHECK (qty_shipped > 0),
    qty_received        NUMERIC(12,4)   NOT NULL DEFAULT 0,
    uom                 VARCHAR(20)     NOT NULL DEFAULT 'EA'
                        REFERENCES ecommerce.units_of_measure(uom_code),
    UNIQUE (transfer_id, line_no)
);
COMMENT ON TABLE ecommerce.transfer_order_lines IS
    'Ship: TRANSFER ledger (-qty at source), qty_in_transit += at destination.
     Receive: TRANSFER ledger (+qty at destination), qty_in_transit -=.';

-- 9. RETURNS (RMA)
--    Reverse logistics is first-class: reason (why), condition + disposition
--    (what to do), and timestamps (how fast it got back to sellable stock).

CREATE TABLE ecommerce.return_reasons (
    reason_id           BIGSERIAL       PRIMARY KEY,
    code                VARCHAR(30)     NOT NULL UNIQUE,
    name                VARCHAR(120)    NOT NULL,
    reason_group        VARCHAR(20)     NOT NULL DEFAULT 'OTHER',
    is_vendor_fault     BOOLEAN         NOT NULL DEFAULT FALSE,
    counts_as_defect    BOOLEAN         NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE
);
COMMENT ON COLUMN ecommerce.return_reasons.reason_group IS
    'FIT | QUALITY | DESCRIPTION | LOGISTICS | PREFERENCE | MULTI_BUY | OTHER';

CREATE TABLE ecommerce.return_orders (
    return_id               BIGSERIAL       PRIMARY KEY,
    return_no               VARCHAR(30)     NOT NULL UNIQUE,   -- series RMA_NO
    order_id                BIGINT          NOT NULL
                            REFERENCES ecommerce.sales_orders(order_id),
    customer_id             BIGINT          NOT NULL
                            REFERENCES ecommerce.customers(customer_id),
    channel_id              BIGINT          REFERENCES ecommerce.sales_channels(channel_id),
    status                  ecommerce.return_status     NOT NULL DEFAULT 'REQUESTED',
    resolution              ecommerce.return_resolution NOT NULL DEFAULT 'REFUND',
    return_location_id      BIGINT          REFERENCES ecommerce.locations(location_id),
    requested_at            TIMESTAMPTZ     NOT NULL DEFAULT now(),
    approved_at             TIMESTAMPTZ,
    received_at             TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    refund_amount           NUMERIC(18,4)   NOT NULL DEFAULT 0,
    restocking_fee          NUMERIC(18,4)   NOT NULL DEFAULT 0,
    store_credit_amount     NUMERIC(18,4)   NOT NULL DEFAULT 0,
    payment_ref             TEXT,
    is_multi_buy_suspected  BOOLEAN         NOT NULL DEFAULT FALSE,
    approval_request_id     BIGINT          REFERENCES platform.approval_requests(request_id),
    notes                   TEXT,
    created_by              BIGINT          REFERENCES platform.users(user_id),
    created_at              TIMESTAMPTZ     NOT NULL DEFAULT now(),
    changed_by              BIGINT          REFERENCES platform.users(user_id),
    changed_at              TIMESTAMPTZ
);
COMMENT ON COLUMN ecommerce.return_orders.is_multi_buy_suspected IS
    'Set when the order held several variants of one item (size/colour
     "bracketing"). Analytics flag only; never blocks the return.';
CREATE INDEX idx_ecom_returns_order    ON ecommerce.return_orders(order_id);
CREATE INDEX idx_ecom_returns_customer ON ecommerce.return_orders(customer_id, requested_at);
CREATE INDEX idx_ecom_returns_open     ON ecommerce.return_orders(status)
    WHERE status NOT IN ('COMPLETED','REJECTED','CANCELLED');

CREATE TABLE ecommerce.return_order_lines (
    return_line_id          BIGSERIAL       PRIMARY KEY,
    return_id               BIGINT          NOT NULL
                            REFERENCES ecommerce.return_orders(return_id) ON DELETE CASCADE,
    line_no                 INT             NOT NULL,
    order_line_id           BIGINT          NOT NULL
                            REFERENCES ecommerce.sales_order_lines(line_id),
    item_id                 BIGINT          NOT NULL
                            REFERENCES ecommerce.items(item_id),
    variant_id              BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    lot_id                  BIGINT          REFERENCES ecommerce.item_lots(lot_id),
    serial_id               BIGINT          REFERENCES ecommerce.item_serial_numbers(serial_id),
    qty_returned            NUMERIC(12,4)   NOT NULL CHECK (qty_returned > 0),
    qty_restocked           NUMERIC(12,4)   NOT NULL DEFAULT 0,
    reason_id               BIGINT          REFERENCES ecommerce.return_reasons(reason_id),
    reason_note             TEXT,
    item_condition          VARCHAR(20),
    disposition             ecommerce.return_disposition NOT NULL DEFAULT 'PENDING',
    restock_location_id     BIGINT          REFERENCES ecommerce.locations(location_id),
    restock_bin_id          BIGINT          REFERENCES ecommerce.location_bins(bin_id),
    exchange_item_id        BIGINT          REFERENCES ecommerce.items(item_id),
    exchange_variant_id     BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    refund_amount           NUMERIC(18,4)   NOT NULL DEFAULT 0,
    inspected_by            BIGINT          REFERENCES platform.users(user_id),
    inspected_at            TIMESTAMPTZ,
    restocked_at            TIMESTAMPTZ,
    UNIQUE (return_id, line_no)
);
COMMENT ON COLUMN ecommerce.return_order_lines.item_condition IS
    'SEALED | LIKE_NEW | USED | DAMAGED | DEFECTIVE | MISSING_PARTS';
COMMENT ON TABLE ecommerce.return_order_lines IS
    'Restock posts RETURN_SALE ledger (+qty) at restock_location/bin.
     SCRAP posts NEGATIVE_ADJMT with an adjustment_reason. Return-to-shelf
     speed = restocked_at - ecommerce.return_orders.received_at.';
CREATE INDEX idx_ecom_return_lines_item   ON ecommerce.return_order_lines(item_id, variant_id);
CREATE INDEX idx_ecom_return_lines_reason ON ecommerce.return_order_lines(reason_id);
CREATE INDEX idx_ecom_return_lines_pending ON ecommerce.return_order_lines(disposition)
    WHERE disposition = 'PENDING';

-- 10. ADJUSTMENT REASONS AND CYCLE COUNTS

CREATE TABLE ecommerce.adjustment_reasons (
    reason_id           BIGSERIAL       PRIMARY KEY,
    code                VARCHAR(30)     NOT NULL UNIQUE,
    name                VARCHAR(120)    NOT NULL,
    direction           VARCHAR(4)      NOT NULL DEFAULT 'BOTH',
    is_shrinkage        BOOLEAN         NOT NULL DEFAULT FALSE,
    gl_account_code     VARCHAR(20),
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE
);
COMMENT ON COLUMN ecommerce.adjustment_reasons.direction IS 'IN | OUT | BOTH';

ALTER TABLE ecommerce.item_ledger_entries
    ADD COLUMN reason_id BIGINT REFERENCES ecommerce.adjustment_reasons(reason_id),
    ADD COLUMN bin_id    BIGINT REFERENCES ecommerce.location_bins(bin_id);
CREATE INDEX idx_ecom_ledger_sales
    ON ecommerce.item_ledger_entries (item_id, location_id, posting_date)
    WHERE entry_type = 'SALE';

CREATE TABLE ecommerce.stock_counts (
    count_id            BIGSERIAL       PRIMARY KEY,
    count_no            VARCHAR(30)     NOT NULL UNIQUE,   -- series CNT_NO
    location_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    bin_id              BIGINT          REFERENCES ecommerce.location_bins(bin_id),
    count_type          ecommerce.count_type    NOT NULL DEFAULT 'CYCLE',
    abc_class_filter    ecommerce.abc_class,
    status              ecommerce.count_status  NOT NULL DEFAULT 'OPEN',
    scheduled_for       DATE,
    started_at          TIMESTAMPTZ,
    posted_at           TIMESTAMPTZ,
    posted_by           BIGINT          REFERENCES platform.users(user_id),
    notes               TEXT,
    created_by          BIGINT          REFERENCES platform.users(user_id),
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
CREATE INDEX idx_ecom_counts_status ON ecommerce.stock_counts(location_id, status);

CREATE TABLE ecommerce.stock_count_lines (
    count_line_id       BIGSERIAL       PRIMARY KEY,
    count_id            BIGINT          NOT NULL
                        REFERENCES ecommerce.stock_counts(count_id) ON DELETE CASCADE,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id),
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    lot_id              BIGINT          REFERENCES ecommerce.item_lots(lot_id),
    bin_id              BIGINT          REFERENCES ecommerce.location_bins(bin_id),
    system_qty          NUMERIC(12,4)   NOT NULL,
    counted_qty         NUMERIC(12,4),
    variance_qty        NUMERIC(12,4)   GENERATED ALWAYS AS (counted_qty - system_qty) STORED,
    reason_id           BIGINT          REFERENCES ecommerce.adjustment_reasons(reason_id),
    needs_recount       BOOLEAN         NOT NULL DEFAULT FALSE,
    counted_by          BIGINT          REFERENCES platform.users(user_id),
    counted_at          TIMESTAMPTZ,
    ledger_entry_id     BIGINT          REFERENCES ecommerce.item_ledger_entries(entry_id)
);
COMMENT ON COLUMN ecommerce.stock_count_lines.system_qty IS
    'Snapshot of on-hand when the line was generated, so late movements
     during the count are visible as variance rather than silently lost.';
COMMENT ON COLUMN ecommerce.stock_count_lines.variance_qty IS
    'Generated: counted_qty - system_qty. Read-only in jOOQ Record. NULL
     until counted.';
CREATE UNIQUE INDEX uq_ecom_count_lines
    ON ecommerce.stock_count_lines
       (count_id, item_id, COALESCE(variant_id, -1), COALESCE(lot_id, -1), COALESCE(bin_id, -1));

-- 11. COST LAYERS (FIFO / LIFO valuation, oldest-first picking)

CREATE TABLE ecommerce.inventory_cost_layers (
    layer_id            BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id),
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id),
    lot_id              BIGINT          REFERENCES ecommerce.item_lots(lot_id),
    location_id         BIGINT          NOT NULL
                        REFERENCES ecommerce.locations(location_id),
    ledger_entry_id     BIGINT          NOT NULL
                        REFERENCES ecommerce.item_ledger_entries(entry_id),
    received_date       DATE            NOT NULL DEFAULT CURRENT_DATE,
    original_qty        NUMERIC(12,4)   NOT NULL CHECK (original_qty > 0),
    remaining_qty       NUMERIC(12,4)   NOT NULL CHECK (remaining_qty >= 0),
    unit_cost           NUMERIC(18,4)   NOT NULL,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON TABLE ecommerce.inventory_cost_layers IS
    'One layer per receipt. Sales consume remaining_qty oldest-first (FIFO)
     or newest-first (LIFO); AVERAGE/STANDARD items ignore layers for costing
     but layers still give the age profile used by dead_stock().';
CREATE INDEX idx_ecom_layers_open
    ON ecommerce.inventory_cost_layers (item_id, location_id, COALESCE(variant_id, -1), received_date)
    WHERE remaining_qty > 0;

-- 12. ANALYTICS TABLES (written by background jobs, read by dashboards)

CREATE TABLE ecommerce.item_classifications (
    classification_id   BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id) ON DELETE CASCADE,
    location_id         BIGINT          REFERENCES ecommerce.locations(location_id) ON DELETE CASCADE,
    period_start        DATE            NOT NULL,
    period_end          DATE            NOT NULL,
    basis               VARCHAR(10)     NOT NULL DEFAULT 'REVENUE',
    metric_value        NUMERIC(18,4)   NOT NULL DEFAULT 0,
    rank_no             INT             NOT NULL,
    cumulative_pct      NUMERIC(7,4)    NOT NULL,
    abc_class           ecommerce.abc_class NOT NULL,
    cycle_count_days    INT,
    computed_at         TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON COLUMN ecommerce.item_classifications.basis IS
    'REVENUE | UNITS | MARGIN';
COMMENT ON COLUMN ecommerce.item_classifications.cycle_count_days IS
    'Recommended count frequency for this class (e.g. A=7, B=30, C=90).
     Cycle-count generator reads this to pick lines.';
CREATE UNIQUE INDEX uq_ecom_item_class
    ON ecommerce.item_classifications
       (item_id, COALESCE(variant_id, -1), COALESCE(location_id, -1), period_end, basis);

-- Daily demand at the variant level. Candidate for monthly partitioning
-- once volume demands it.
CREATE TABLE ecommerce.item_sales_daily (
    sales_day_id        BIGSERIAL       PRIMARY KEY,
    sales_date          DATE            NOT NULL,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id) ON DELETE CASCADE,
    location_id         BIGINT          REFERENCES ecommerce.locations(location_id),
    channel_id          BIGINT          REFERENCES ecommerce.sales_channels(channel_id),
    units_sold          NUMERIC(12,4)   NOT NULL DEFAULT 0,
    units_returned      NUMERIC(12,4)   NOT NULL DEFAULT 0,
    net_revenue         NUMERIC(18,4)   NOT NULL DEFAULT 0,
    was_stocked_out     BOOLEAN         NOT NULL DEFAULT FALSE
);
COMMENT ON COLUMN ecommerce.item_sales_daily.was_stocked_out IS
    'TRUE when available stock hit zero that day. Forecasting must treat
     these days as censored demand, not as genuinely low demand.';
CREATE UNIQUE INDEX uq_ecom_sales_daily
    ON ecommerce.item_sales_daily
       (sales_date, item_id, COALESCE(variant_id, -1), COALESCE(location_id, -1), COALESCE(channel_id, -1));
CREATE INDEX idx_ecom_sales_daily_item
    ON ecommerce.item_sales_daily (item_id, sales_date);

CREATE TABLE ecommerce.demand_forecasts (
    forecast_id         BIGSERIAL       PRIMARY KEY,
    item_id             BIGINT          NOT NULL
                        REFERENCES ecommerce.items(item_id) ON DELETE CASCADE,
    variant_id          BIGINT          REFERENCES ecommerce.item_variants(variant_id) ON DELETE CASCADE,
    location_id         BIGINT          REFERENCES ecommerce.locations(location_id),
    period_start        DATE            NOT NULL,
    period_end          DATE            NOT NULL,
    forecast_qty        NUMERIC(12,4)   NOT NULL,
    lower_qty           NUMERIC(12,4),
    upper_qty           NUMERIC(12,4),
    method              VARCHAR(30)     NOT NULL DEFAULT 'MOVING_AVG',
    model_version       VARCHAR(40),
    actual_qty          NUMERIC(12,4),
    generated_at        TIMESTAMPTZ     NOT NULL DEFAULT now()
);
COMMENT ON COLUMN ecommerce.demand_forecasts.actual_qty IS
    'Back-filled after period_end so forecast accuracy can be tracked per method.';
CREATE UNIQUE INDEX uq_ecom_demand_forecasts
    ON ecommerce.demand_forecasts
       (item_id, COALESCE(variant_id, -1), COALESCE(location_id, -1), period_start, period_end, method);

-- 13. VIEWS AND FUNCTIONS

-- Items at or below their reorder point, counting inbound stock. The policy
-- lookup picks the most specific active row, then falls back to the item.
CREATE OR REPLACE VIEW ecommerce.v_reorder_alerts AS
SELECT
    i.item_id,
    i.item_no,
    i.name                                   AS item_name,
    inv.variant_id,
    inv.location_id,
    inv.qty_available,
    inv.qty_in_transit,
    COALESCE(po.open_po_qty, 0)              AS open_po_qty,
    COALESCE(pol.reorder_point, i.reorder_point) AS reorder_point,
    COALESCE(pol.reorder_qty,   i.reorder_qty)   AS reorder_qty
FROM ecommerce.inventory_by_location inv
JOIN ecommerce.items i ON i.item_id = inv.item_id
LEFT JOIN LATERAL (
    SELECT p.reorder_point, p.reorder_qty
    FROM ecommerce.inventory_policies p
    WHERE p.item_id = inv.item_id
      AND p.is_active
      AND (p.variant_id  IS NULL OR p.variant_id  = inv.variant_id)
      AND (p.location_id IS NULL OR p.location_id = inv.location_id)
    ORDER BY (p.variant_id IS NOT NULL) DESC, (p.location_id IS NOT NULL) DESC
    LIMIT 1
) pol ON TRUE
LEFT JOIN LATERAL (
    SELECT SUM(l.qty_ordered - l.qty_received) AS open_po_qty
    FROM ecommerce.purchase_order_lines l
    JOIN ecommerce.purchase_orders h ON h.po_id = l.po_id
    WHERE l.item_id = inv.item_id
      AND l.variant_id IS NOT DISTINCT FROM inv.variant_id
      AND h.location_id = inv.location_id
      AND h.status IN ('SENT','PARTIAL')
) po ON TRUE
WHERE i.item_type = 'INVENTORY'
  AND i.status = 'ACTIVE'
  AND COALESCE(pol.reorder_point, i.reorder_point) IS NOT NULL
  AND inv.qty_available + inv.qty_in_transit + COALESCE(po.open_po_qty, 0)
        <= COALESCE(pol.reorder_point, i.reorder_point);

-- Return rate per item/variant. Variant-level rates show which sizes or
-- configurations are driving returns (fit problems, defects).
CREATE OR REPLACE VIEW ecommerce.v_variant_return_rate AS
WITH sold AS (
    SELECT item_id, variant_id, SUM(qty_shipped) AS units_shipped
    FROM ecommerce.sales_order_lines
    GROUP BY item_id, variant_id
), ret AS (
    SELECT rl.item_id, rl.variant_id, SUM(rl.qty_returned) AS units_returned
    FROM ecommerce.return_order_lines rl
    JOIN ecommerce.return_orders ro ON ro.return_id = rl.return_id
    WHERE ro.status NOT IN ('REJECTED','CANCELLED')
    GROUP BY rl.item_id, rl.variant_id
)
SELECT
    s.item_id,
    s.variant_id,
    s.units_shipped,
    COALESCE(r.units_returned, 0) AS units_returned,
    ROUND(100 * COALESCE(r.units_returned, 0) / NULLIF(s.units_shipped, 0), 2)
        AS return_rate_pct
FROM sold s
LEFT JOIN ret r
       ON r.item_id = s.item_id
      AND r.variant_id IS NOT DISTINCT FROM s.variant_id;

-- Stock that has not sold for p_days. Cost tied up = qty * item unit_cost.
CREATE OR REPLACE FUNCTION ecommerce.dead_stock(p_days INTEGER DEFAULT 180)
RETURNS TABLE (
    item_id          BIGINT,
    variant_id       BIGINT,
    location_id      BIGINT,
    qty_on_hand      NUMERIC,
    last_sale_date   DATE,
    days_since_sale  INTEGER,
    cost_tied_up     NUMERIC
) AS $$
    SELECT
        inv.item_id,
        inv.variant_id,
        inv.location_id,
        inv.qty_on_hand,
        ls.last_sale_date,
        (CURRENT_DATE - COALESCE(ls.last_sale_date, i.created_at::date))::INTEGER,
        inv.qty_on_hand * i.unit_cost
    FROM ecommerce.inventory_by_location inv
    JOIN ecommerce.items i ON i.item_id = inv.item_id
    LEFT JOIN LATERAL (
        SELECT MAX(l.posting_date) AS last_sale_date
        FROM ecommerce.item_ledger_entries l
        WHERE l.item_id = inv.item_id
          AND l.location_id = inv.location_id
          AND l.variant_id IS NOT DISTINCT FROM inv.variant_id
          AND l.entry_type = 'SALE'
    ) ls ON TRUE
    WHERE inv.qty_on_hand > 0
      AND COALESCE(ls.last_sale_date, i.created_at::date) < CURRENT_DATE - p_days
    ORDER BY inv.qty_on_hand * i.unit_cost DESC;
$$ LANGUAGE sql STABLE;

-- 14. SEEDS - REFERENCE DATA

INSERT INTO ecommerce.adjustment_reasons (code, name, direction, is_shrinkage) VALUES
    ('COUNT_VARIANCE', 'Cycle / physical count variance', 'BOTH', FALSE),
    ('DAMAGED',        'Damaged in storage or handling',  'OUT',  TRUE),
    ('THEFT',          'Theft or unexplained loss',       'OUT',  TRUE),
    ('EXPIRED',        'Expired or past shelf life',      'OUT',  TRUE),
    ('FOUND',          'Found stock',                     'IN',   FALSE),
    ('SAMPLE',         'Sample or marketing use',         'OUT',  FALSE),
    ('DATA_FIX',       'System or data correction',       'BOTH', FALSE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO ecommerce.return_reasons
    (code, name, reason_group, is_vendor_fault, counts_as_defect) VALUES
    ('DOES_NOT_FIT',     'Does not fit / wrong size or spec', 'FIT',         FALSE, FALSE),
    ('DEFECTIVE',        'Defective or faulty',               'QUALITY',     TRUE,  TRUE),
    ('DAMAGED_TRANSIT',  'Damaged in transit',                'LOGISTICS',   FALSE, TRUE),
    ('NOT_AS_DESCRIBED', 'Not as described or pictured',      'DESCRIPTION', FALSE, FALSE),
    ('WRONG_ITEM',       'Wrong item sent',                   'LOGISTICS',   FALSE, FALSE),
    ('ARRIVED_LATE',     'Arrived too late',                  'LOGISTICS',   FALSE, FALSE),
    ('CHANGED_MIND',     'Changed mind / no longer wanted',   'PREFERENCE',  FALSE, FALSE),
    ('MULTI_BUY',        'Bought several options to compare', 'MULTI_BUY',   FALSE, FALSE),
    ('OTHER',            'Other',                             'OTHER',       FALSE, FALSE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO ecommerce.sales_channels (code, name, channel_type, default_location_id)
SELECT v.code, v.name, v.channel_type, l.location_id
FROM (VALUES
    ('WEB', 'Online store',    'WEB'),
    ('POS', 'In-store / POS',  'POS')
) AS v(code, name, channel_type)
CROSS JOIN ecommerce.locations l
WHERE l.code = 'MAIN'
ON CONFLICT (code) DO NOTHING;

-- Starter attribute vocabulary and templates. Optional: delete or extend per
-- deployment. Nothing in the schema depends on these rows.
INSERT INTO ecommerce.attribute_definitions
    (code, name, attribute_type, is_variant_axis, is_filterable, is_searchable, sort_order) VALUES
    ('SIZE',     'Size',       'LIST', TRUE,  TRUE, FALSE, 10),
    ('COLOR',    'Colour',     'LIST', TRUE,  TRUE, FALSE, 20),
    ('MATERIAL', 'Material',   'LIST', FALSE, TRUE, TRUE,  30),
    ('CAPACITY', 'Capacity',   'LIST', TRUE,  TRUE, FALSE, 40),
    ('BRAND_LINE','Product line','TEXT', FALSE, TRUE, TRUE,  50)
ON CONFLICT (code) DO NOTHING;

INSERT INTO ecommerce.attribute_sets (code, name, description) VALUES
    ('GENERAL', 'General goods',     'No variant axes by default'),
    ('APPAREL', 'Apparel & footwear','Size x colour matrix with material'),
    ('CAPACITY_COLOR', 'Capacity & colour goods', 'Storage / volume x colour, e.g. devices, bottles')
ON CONFLICT (code) DO NOTHING;

INSERT INTO ecommerce.attribute_set_members (attribute_set_id, attribute_id, is_required, sort_order)
SELECT s.attribute_set_id, a.attribute_id, m.is_required, m.sort_order
FROM (VALUES
    ('APPAREL',        'COLOR',    TRUE,  1),
    ('APPAREL',        'SIZE',     TRUE,  2),
    ('APPAREL',        'MATERIAL', FALSE, 3),
    ('CAPACITY_COLOR', 'CAPACITY', TRUE,  1),
    ('CAPACITY_COLOR', 'COLOR',    FALSE, 2)
) AS m(set_code, attr_code, is_required, sort_order)
JOIN ecommerce.attribute_sets s        ON s.code = m.set_code
JOIN ecommerce.attribute_definitions a ON a.code = m.attr_code
ON CONFLICT DO NOTHING;

-- 15. NUMBER SERIES (platform standard: header + effective-dated line)
--     NOTE: V1 section 16 inserts prefix/next_no/min_no/max_no into
--     platform.number_series. Those columns do not exist in the current
--     platform schema, so delete that INSERT from V1 and rely on this block,
--     which seeds the V1 entities (ITEM_NO, CUST_NO, SO_NO, CN_NO, PLAN_CODE)
--     together with the V2 ones.

INSERT INTO platform.number_series
    (product_id, series_code, description, manual_nos_allowed, is_default, date_order, is_active)
SELECT p.product_id, v.series_code, v.description, FALSE, TRUE, FALSE, TRUE
FROM platform.products p,
(VALUES
    ('ITEM_NO',   'Item Numbers'),
    ('CUST_NO',   'Customer Numbers'),
    ('SO_NO',     'Sales Order Numbers'),
    ('CN_NO',     'Credit Note Numbers'),
    ('PLAN_CODE', 'Subscription Plan Codes'),
    ('VEN_NO',    'Vendor Numbers'),
    ('PO_NO',     'Purchase Order Numbers'),
    ('TO_NO',     'Transfer Order Numbers'),
    ('RMA_NO',    'Return Order Numbers'),
    ('CNT_NO',    'Stock Count Numbers')
) AS v(series_code, description)
WHERE p.product_code = 'ECOMMERCE'
ON CONFLICT (series_code) DO NOTHING;

INSERT INTO platform.number_series_line
    (series_id, line_number, starting_no, increment_by)
SELECT ns.series_id, 10000, v.starting_no, 1
FROM platform.number_series ns
JOIN (VALUES
    ('ITEM_NO',   'ITM-001000'),
    ('CUST_NO',   'CST-001000'),
    ('SO_NO',     'SO-001000'),
    ('CN_NO',     'CN-001000'),
    ('PLAN_CODE', 'SUB-000100'),
    ('VEN_NO',    'VEN-000001'),
    ('PO_NO',     'PO-000001'),
    ('TO_NO',     'TO-000001'),
    ('RMA_NO',    'RMA-000001'),
    ('CNT_NO',    'CNT-000001')
) AS v(series_code, starting_no) ON v.series_code = ns.series_code
ON CONFLICT (series_id, line_number) DO NOTHING;

-- 16. AUDIT REGISTRATION (current platform.audit_config shape)
--     NOTE: V1 section 14 uses audited_operations / excluded_columns, which
--     are not columns of platform.audit_config (they are audit_creates /
--     audit_updates / audit_deletes / excluded_fields). Delete that INSERT
--     from V1; this block registers the V1 tables and the V2 tables.
--     Append-only tables (ledger) audit creates only.

INSERT INTO platform.audit_config
    (product_id, table_schema, table_name,
     audit_creates, audit_updates, audit_deletes, excluded_fields)
SELECT p.product_id, 'ecommerce', v.table_name,
       v.audit_creates, v.audit_updates, v.audit_deletes, v.excluded_fields
FROM platform.products p,
(VALUES
    -- V1 tables
    ('items',                  TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('item_variants',          TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('item_prices',            TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('item_lots',              TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('item_serial_numbers',    TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('inventory_by_location',  FALSE, TRUE,  FALSE, ARRAY['updated_at']),
    ('item_ledger_entries',    TRUE,  FALSE, FALSE, ARRAY[]::TEXT[]),
    ('sales_orders',           TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('sales_order_lines',      TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('customers',              TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('customer_subscriptions', TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('digital_entitlements',   TRUE,  TRUE,  FALSE, ARRAY[]::TEXT[]),
    ('brands',                 TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('item_categories',        TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    -- V2 tables
    ('vendors',                TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('item_vendors',           TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('inventory_policies',     TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('inventory_by_bin',       FALSE, TRUE,  FALSE, ARRAY['updated_at']),
    ('purchase_orders',        TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('purchase_order_lines',   TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('transfer_orders',        TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('return_orders',          TRUE,  TRUE,  TRUE,  ARRAY['changed_at']),
    ('return_order_lines',     TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('stock_counts',           TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('stock_count_lines',      TRUE,  TRUE,  FALSE, ARRAY[]::TEXT[]),
    ('collections',            TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[]),
    ('attribute_sets',         TRUE,  TRUE,  TRUE,  ARRAY[]::TEXT[])
) AS v(table_name, audit_creates, audit_updates, audit_deletes, excluded_fields)
WHERE p.product_code = 'ECOMMERCE'
ON CONFLICT (table_schema, table_name) DO NOTHING;

-- END OF MIGRATION
