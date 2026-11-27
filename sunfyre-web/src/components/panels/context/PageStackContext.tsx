import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ComponentType,
    type ReactNode,
} from "react";

export interface PageStackEntry<TProps = Record<string, unknown>> {
    id:        number;
    title:     string;
    component: ComponentType<TProps & PageStackChildProps>;
    props:     TProps;
    callback?: (data: unknown) => void;
    width?:    "sm" | "md" | "lg" | "xl" | "full";
}

export interface PageStackChildProps {
    onPageResolve: (data?: unknown) => void;
    onPageClose:   () => void;
    openPage:      PageStackContextValue["openPage"];
}

interface PageStackContextValue {
    openPage: <TProps extends Record<string, unknown>>(
        title:     string,
        component: ComponentType<TProps & PageStackChildProps>,
        props?:    TProps,
        callback?: (data: unknown) => void,
        width?:    PageStackEntry["width"]
    ) => void;
    closePage:  () => void;
    closeAll:   () => void;
    stackDepth: number;
}

const Context = createContext<PageStackContextValue | null>(null);

export function usePageStack(): PageStackContextValue {
    const ctx = useContext(Context);
    if (!ctx) throw new Error("usePageStack must be used inside PageStackProvider");
    return ctx;
}

interface DepthStyle {
    width:     string;
    transform: string;
}

function getDepthStyle(
    index:    number,
    stackLen: number,
    width?:   PageStackEntry["width"],
): DepthStyle {
    const distFromTop = stackLen - 1 - index;

    // A "full" entry fills the whole area below the Navbar.
    // Every other width keeps the original 90vw / 93vw stacking look.
    if (width === "full") {
        return {
            width:     "100vw",
            transform: `translateX(-50%)`,
        };
    }

    let widthVw: number;
    if (distFromTop === 0) {
        widthVw = 90;
    } else if (distFromTop === 1) {
        widthVw = 93;
    } else {
        widthVw = 93 + (distFromTop - 1) * 3;
    }
    widthVw = Math.min(widthVw, 98);

    return {
        width:     `${widthVw}vw`,
        transform: `translateX(-50%)`,
    };
}

export function PageStackProvider({ children }: { children: ReactNode }) {
    const [stack, setStack] = useState<PageStackEntry[]>([]);
    const counterRef = useRef(0);

    const openPage = useCallback(<TProps extends Record<string, unknown>>(
        title:     string,
        component: ComponentType<TProps & PageStackChildProps>,
        props:     TProps = {} as TProps,
        callback?: (data: unknown) => void,
        width:     PageStackEntry["width"] = "lg",
    ) => {
        counterRef.current += 1;
        setStack(prev => [
            ...prev,
            {
                id:        counterRef.current,
                title,
                component: component as ComponentType<Record<string, unknown> & PageStackChildProps>,
                props:     props as Record<string, unknown>,
                callback,
                width,
            },
        ]);
    }, []);

    const closePage = useCallback(() => setStack(prev => prev.slice(0, -1)), []);
    const closeAll  = useCallback(() => setStack([]), []);

    // ESC closes top panel
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && stack.length > 0) closePage();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [stack.length, closePage]);

    return (
        <Context.Provider value={{ openPage, closePage, closeAll, stackDepth: stack.length }}>
            {children}

            {stack.length > 0 && (
                <div className="ps-root" aria-modal="true" role="dialog">
                    {stack.map((entry, index) => {
                        const isTop       = index === stack.length - 1;
                        const PageComp    = entry.component;
                        const depth       = getDepthStyle(index, stack.length, entry.width);
                        const distFromTop = stack.length - 1 - index;

                        const handleResolve = (data?: unknown) => {
                            entry.callback?.(data);
                            setStack(prev => prev.slice(0, -1));
                        };
                        const handleClose = () => setStack(prev => prev.slice(0, -1));

                        // Very light scrim — BC style
                        const backdropOpacity = isTop ? 0.18 : 0;

                        return (
                            <React.Fragment key={entry.id}>
                                <div
                                    className={`ps-backdrop ${isTop ? "ps-backdrop--active" : "ps-backdrop--passive"}`}
                                    style={{
                                        zIndex:          1000 + index * 2,
                                        backgroundColor: `rgba(0,0,0,${backdropOpacity})`,
                                    }}
                                    onClick={isTop ? handleClose : undefined}
                                />

                                {/* Panel */}
                                <div
                                    className={
                                        `ps-panel ${isTop ? "ps-panel--top" : "ps-panel--buried"}` +
                                        `${entry.width === "full" ? " ps-panel--full" : ""}`
                                    }
                                    data-depth={distFromTop}
                                    style={{
                                        zIndex:    1001 + index * 2,
                                        width:     depth.width,
                                        transform: depth.transform,  // always translateX(-50%)
                                    }}
                                    role="document"
                                >
                                    {/* Header */}
                                    {/*<div className="ps-panel__header">*/}
                                    {/*    <div className="ps-panel__breadcrumb">*/}
                                    {/*        {stack.slice(0, index).map((e, i) => (*/}
                                    {/*            <span key={e.id} className="ps-panel__crumb">*/}
                                    {/*                <span*/}
                                    {/*                    className="ps-panel__crumb-link"*/}
                                    {/*                    onClick={() => setStack(prev => prev.slice(0, i + 1))}*/}
                                    {/*                >*/}
                                    {/*                    {e.title}*/}
                                    {/*                </span>*/}
                                    {/*                <span className="ps-panel__crumb-sep"> / </span>*/}
                                    {/*            </span>*/}
                                    {/*        ))}*/}
                                    {/*        <span className="ps-panel__crumb-current">*/}
                                    {/*            {entry.title}*/}
                                    {/*        </span>*/}
                                    {/*    </div>*/}

                                    {/*    <div className="ps-panel__actions">*/}
                                    {/*        {stack.length > 1 && isTop && (*/}
                                    {/*            <button*/}
                                    {/*                className="ps-panel__nav-btn"*/}
                                    {/*                onClick={() => setStack(prev => prev.slice(0, -1))}*/}
                                    {/*                title="Back"*/}
                                    {/*            >*/}
                                    {/*                ←*/}
                                    {/*            </button>*/}
                                    {/*        )}*/}
                                    {/*        {stack.length > 1 && isTop && (*/}
                                    {/*            <button*/}
                                    {/*                className="ps-panel__nav-btn"*/}
                                    {/*                onClick={closeAll}*/}
                                    {/*                title="Close all"*/}
                                    {/*            >*/}
                                    {/*                ✕✕*/}
                                    {/*            </button>*/}
                                    {/*        )}*/}
                                    {/*        <button*/}
                                    {/*            className="ps-panel__close-btn"*/}
                                    {/*            onClick={handleClose}*/}
                                    {/*            title="Close"*/}
                                    {/*        >*/}
                                    {/*            ✕*/}
                                    {/*        </button>*/}
                                    {/*    </div>*/}
                                    {/*</div>*/}

                                    <div className="ps-panel__body">
                                        <PageComp
                                            {...(entry.props as any)}
                                            openPage={openPage}
                                            onPageResolve={handleResolve}
                                            onPageClose={handleClose}
                                        />
                                    </div>
                                </div>

                            </React.Fragment>
                        );
                    })}
                </div>
            )}
        </Context.Provider>
    );
}
