
const xmlSafePattern = /^[^&<>\"']*$/;
const xmlSafeMessage = "Cannot contain characters: & < > \" '";


// ------MONITORED SERVICE FORM SCHEMA------
export const monitoredServiceFormSchema = {
    id: "monitored-service-form",
    meta: {
        // title: "Create Monitored Service",
        subtitle: "Provide the details of the service you want to monitor"
    },

    fields: {
        monitored_service_name: {
            id: "monitored_service_name",
            label: "Service Name",
            renderer: "text",
            placeholder: "Enter service name",
            rules: {
                required: "Service name is required",
                minLength: {
                    value: 3,
                    message: "Name must be at least 3 characters"
                },
                pattern: {
                    value: xmlSafePattern,
                    message: xmlSafeMessage
                }
            }
        },

        monitored_service_url: {
            id: "monitored_service_url",
            label: "Service URL",
            renderer: "url",
            placeholder: "https://example.com",
            rules: {
                required: "URL is required",
                pattern: {
                    value: /^https?:\/\/.+/,
                    message: "Must start with http:// or https://"
                }
            }
        },

        monitored_service_region: {
            id: "monitored_service_region",
            label: "Region",
            renderer: "select",
            placeholder: "default",
            disabled: true,            
            props: {
                data: [
                    { label: "US-East", value: "us-east" },
                    { label: "US-West", value: "us-west" },
                    { label: "EU", value: "eu" },
                    { label: "APAC", value: "apac" },
                    { label: "default", value: "default" }
                ]
            }
        },

        check_interval: {
            id: "check_interval",
            label: "Uptime Check Interval (sec)",
            renderer: "number",
            placeholder: "60",
            props: {
                min: 5,
                max: 86400
            },
           
        },

        is_active: {
            id: "is_active",
            label: "Active",
            renderer: "switch",
            defaultValue: true
      },
            retry_count: {
            id: "retry_count",
            label: "Retry Count",
            renderer: "number",
            placeholder: "3",
            props: { min: 0, max: 10 },
        },

        retry_delay: {
            id: "retry_delay",
            label: "Retry Delay (Sec)",
            renderer: "number",
            placeholder: "10",
            props: { min: 0, max: 300 },
        },

        expected_status_code: {
            id: "expected_status_code",
            label: "Expected Status Code",
            renderer: "number",
            placeholder: "200",
            props: { min: 100, max: 599 },
        },

        ssl_enabled: {
            id: "ssl_enabled",
            label: "SSL Enabled",
            renderer: "switch",
            defaultValue: true
      }
    },

    layout: [
        {
            kind: "section",
            title: "Basic Information",
            withDivider: true,
            children: [
                {
                    kind: "grid",
                    cols: 2,
                    spacing: "md",
                    children: [
                        { kind: "field", fieldId: "monitored_service_name" },
                        { kind: "field", fieldId: "monitored_service_url" }
                    ]
                },
                {
                    kind: "grid",
                    cols: 2,
                    spacing: "md",
                    children: [
                        { kind: "field", fieldId: "monitored_service_region" },
                        { kind: "field", fieldId: "check_interval" }
                    ]
                },
                {
                    kind: "grid",
                    cols: 1,
                    spacing: "md",
                    children: [
                        { kind: "field", fieldId: "is_active" }
                    ]
                }
            ]
        },

        {
            kind: "section",
            title: "Retry & Status Settings",
            withDivider: true,
            children: [
                {
                    kind: "grid",
                    cols: 2,
                    spacing: "md",
                    children: [
                        { kind: "field", fieldId: "retry_count" },
                        { kind: "field", fieldId: "retry_delay" },
                        { kind: "field", fieldId: "expected_status_code" }
                    ]
                },
                {
                    kind: "field",
                    fieldId: "ssl_enabled"
                }
            ]
        }
    ]
};





export const updateServiceSchema = {
  id: "update-monitored-service",
  meta: {
    // title: "Update Monitored Service",
    subtitle: "Modify details for the selected service"
  },
  fields: {
    monitored_service_name: {
      id: "monitored_service_name",
      label: "Service Name",
      renderer: "text",
      rules: {
          required: "Service Name is required",
          pattern: { value: xmlSafePattern, message: xmlSafeMessage }
      }
    },
    monitored_service_url: {
      id: "monitored_service_url",
      label: "Service URL",
      renderer: "text",
      inputType: "url",
      rules: {
        required: "Service URL is required",
        pattern: {
          value: /^https?:\/\/.+/,
          message: "Must be a valid URL"
        }
      }
    },
    monitored_service_region: {
      id: "monitored_service_region",
      label: "Region",
      renderer: "select",
      placeholder: "default",
      disabled: true,            
      props: {
          data: [
              { label: "US-East", value: "us-east" },
              { label: "US-West", value: "us-west" },
              { label: "EU", value: "eu" },
              { label: "APAC", value: "apac" },
              { label: "default", value: "default" }
          ]
      }
  },
    check_interval: {
      id: "check_interval",
      label: "Check Interval (Sec)",
      renderer: "number",
      props: { min: 1 }
    },
    retry_count: {
      id: "retry_count",
      label: "Retry Count",
      renderer: "number",
      props: { min: 0 }
    },
    retry_delay: {
      id: "retry_delay",
      label: "Retry Delay (Sec)",
      renderer: "number",
      props: { min: 0 }
    },
    expected_status_code: {
      id: "expected_status_code",
      label: "Expected Status Code",
      renderer: "number",
      props: { min: 100, max: 599 }
    },
    ssl_enabled: {
      id: "ssl_enabled",
      label: "SSL Enabled",
      renderer: "switch",
      defaultValue: true
    }
  },
  layout: [
    {
      kind: "section",
      title: "Service Details",
      withDivider: true,
      children: [
        {
          kind: "grid",
          cols: 2,
          spacing: "md",
          children: [
            { kind: "field", fieldId: "monitored_service_name" },
            { kind: "field", fieldId: "monitored_service_url" },
            { kind: "field", fieldId: "monitored_service_region" },
            { kind: "field", fieldId: "ssl_enabled" }
          ]
        }
      ]
    },
    {
      kind: "section",
      title: "Monitoring Configuration",
      withDivider: true,
      children: [
        {
          kind: "grid",
          cols: 2,
          spacing: "md",
          children: [
            { kind: "field", fieldId: "check_interval" },
            { kind: "field", fieldId: "retry_count" },
            { kind: "field", fieldId: "retry_delay" },
            { kind: "field", fieldId: "expected_status_code" }
          ]
        }
      ]
    }
  ]
};



