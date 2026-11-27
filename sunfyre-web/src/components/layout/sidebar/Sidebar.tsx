import React from "react";
import { useTheme } from "@/context/ThemeProvider.tsx";
import NavMenu from "./NavMenu.tsx";
import {OpenIcon} from "@components/DataTable/utils/Icons.tsx";
// import { PANEL_REGISTRY } from "./panelRegistry";

const Sidebar: React.FC = () => {
    const { isSidebarOpen, toggleSidebar } = useTheme();

    // Currently unused - kept for when NAV_ITEMS is replaced by a
    // panel_ids-driven nav. Wiring this in is a separate change.
    // const items = (roleCentre?.panel_ids ?? []).map((id) => PANEL_REGISTRY[id]).filter(Boolean);

    return (
        <aside className={`sidebar ${isSidebarOpen ? "" : "collapsed"}`} aria-label="Primary navigation">
            <NavMenu expanded={isSidebarOpen} onRequestExpand={toggleSidebar} />

            <div className="sidebar-bottom">
                <button
                    type="button"
                    className="sidebar-collapse-btn"
                    onClick={toggleSidebar}
                    aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
                    title={isSidebarOpen ? "Collapse" : "Expand"}
                >
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ transform: isSidebarOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s ease" }}
                    >
                        <OpenIcon size={32} style={{color: "white"}} />
                    </svg>
                    {isSidebarOpen && <span className="sidebar-label">Close</span>}
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;