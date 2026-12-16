import React, {type ComponentProps, type ReactNode, useEffect, useRef, useState} from 'react';
import clsx from 'clsx';

/** Attributes that let keyboard and screen reader users reach and identify a scrolling table. */
const SCROLLABLE_REGION_PROPS = {
  tabIndex: 0,
  role: 'region',
  'aria-label': 'Scrollable table'
} as const;

/**
 * Wraps markdown-rendered tables in a scrollable presentation container.
 *
 * While the table is wider than the container, the container is a focusable, named region, so
 * keyboard users can scroll to the hidden columns in browsers that do not focus scrollers.
 */
export function MarkdownTable({
  className,
  children,
  ...tableProps
}: ComponentProps<'table'>): ReactNode {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isScrollable, setIsScrollable] = useState(false);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    // Both widths are rounded to whole pixels, so a table that overflows by a fraction of a pixel
    // reports a difference of 1 with nothing to scroll to.
    const resizeObserver = new ResizeObserver(() =>
      setIsScrollable(wrapper.scrollWidth - wrapper.clientWidth > 1)
    );
    // The table can outgrow a wrapper that keeps its size, so watch both.
    resizeObserver.observe(wrapper);
    if (wrapper.firstElementChild) {
      resizeObserver.observe(wrapper.firstElementChild);
    }
    return () => resizeObserver.disconnect();
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="docs-markdown-table"
      {...(isScrollable ? SCROLLABLE_REGION_PROPS : null)}
    >
      <table {...tableProps} className={clsx('docs-markdown-table__table', className)}>
        {children}
      </table>
    </div>
  );
}
