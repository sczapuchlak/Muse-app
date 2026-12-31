"use client";
import { useCallback, type TextareaHTMLAttributes } from "react";

/** A text box as tall as what's in it. Browsers that size it themselves (`field-sizing`) are left to it. */
export function AutoText(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const fit = (el: HTMLTextAreaElement) => { if (!el.isConnected || CSS.supports("field-sizing", "content")) return; el.style.height = "auto"; if (el.scrollHeight) el.style.height = `${el.scrollHeight}px`; };
  const watch = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el || CSS.supports("field-sizing", "content")) return;
    let w = 0; const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fit(el); } }); ro.observe(el); return () => ro.disconnect();
  }, []);
  return <textarea rows={1} {...props} ref={watch} onInput={(e) => { fit(e.currentTarget); props.onInput?.(e); }} />;
}
