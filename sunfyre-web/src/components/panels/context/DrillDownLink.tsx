import { type ComponentType, type ReactNode } from "react";
import { usePageStack, type PageStackChildProps, type PageStackEntry } from "./PageStackContext";


interface DrillDownLinkProps<TProps extends Record<string, unknown>> {
    /** Text or element shown as the clickable link */
    children:   ReactNode;
    /** Title shown in the overlay header and breadcrumb */
    title:      string;
    /** The page component to open */
    component:  ComponentType<TProps & PageStackChildProps>;
    /** Props passed to the page component */
    props?:     NoInfer<TProps>;
    /** Called with the resolved data if the overlay calls onPageResolve */
    onResolve?: (data: unknown) => void;
    /** Overlay width — default "lg" */
    width?:     PageStackEntry["width"];
    /** Extra class names on the element */
    className?: string;
    /**
     * If true, renders as a <button> instead of an <a>.
     * Use this when the link is a standalone action (e.g. a tile card).
     */
    asButton?:  boolean;
}

export function DrillDownLink<TProps extends Record<string, unknown>>({
                                                                          children,
                                                                          title,
                                                                          component,
                                                                          props,
                                                                          onResolve,
                                                                          width,
                                                                          className = "",
                                                                          asButton  = false,
                                                                      }: DrillDownLinkProps<TProps>) {
    const { openPage } = usePageStack();

    const handleClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        openPage(title, component, props ?? ({} as TProps), onResolve, width);
    };

    if (asButton) {
        return (
            <button
                type="button"
                className={`ddl-btn ${className}`.trim()}
                onClick={handleClick}
            >
                {children}
            </button>
        );
    }

    return (
        <a
            href="#"
            className={`ddl-link ${className}`.trim()}
            onClick={handleClick}
        >
            {children}
        </a>
    );
}
