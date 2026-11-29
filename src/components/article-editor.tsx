import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { z } from "zod";
import type { articleBlock } from "@/lib/contracts";

type ArticleBlock = z.infer<typeof articleBlock>;
export type ArticleDraft = ArticleBlock & { editorKey: string };
export const articleDrafts = (blocks: ArticleBlock[]): ArticleDraft[] =>
  blocks.map((block, index) => ({ ...block, editorKey: `section-${index}` }));

export function ArticleEditor({
  blocks,
  onChange,
  renderImage,
  disabled = false,
}: {
  blocks: ArticleDraft[];
  onChange: Dispatch<SetStateAction<ArticleDraft[]>>;
  renderImage: (src: string, onChange: (src: string) => void) => ReactNode;
  disabled?: boolean;
}) {
  const instructions = useId();
  const list = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    key: string;
    pointerId: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
    over: string;
    handle: HTMLButtonElement;
  } | null>(null);
  const [preview, setPreview] = useState<{ key: string; over: string } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const cancel = () => {
    const current = drag.current;
    drag.current = null;
    setPreview(null);
    if (current?.handle.hasPointerCapture?.(current.pointerId))
      current.handle.releasePointerCapture(current.pointerId);
  };
  const findTarget = () => {
    const current = drag.current;
    if (!current?.active || !list.current) return;
    const target = document
      .elementFromPoint(current.x, current.y)
      ?.closest<HTMLElement>("[data-article-key]");
    const key = target?.dataset["articleKey"];
    if (!target || !key || !list.current.contains(target)) {
      if (current.over !== current.key) {
        current.over = current.key;
        setPreview({ key: current.key, over: current.key });
      }
      return;
    }
    if (target && key && list.current.contains(target) && key !== current.over) {
      current.over = key;
      setPreview({ key: current.key, over: key });
    }
  };
  useEffect(() => {
    if (!preview) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancel();
        setAnnouncement("Reordering cancelled.");
      }
    };
    window.addEventListener("keydown", escape, true);
    // Scroll the modal when a dragged section reaches its edge, including on touch screens.
    let frame: number;
    const scroll = () => {
      const current = drag.current;
      if (!current?.active) return;
      let parent = list.current?.parentElement;
      while (
        parent &&
        !(
          parent.scrollHeight > parent.clientHeight &&
          /auto|scroll/.test(getComputedStyle(parent).overflowY)
        )
      )
        parent = parent.parentElement;
      if (parent) {
        const rect = parent.getBoundingClientRect();
        const edge =
          current.y < Math.max(rect.top, 0) + 48
            ? -12
            : current.y > Math.min(rect.bottom, window.innerHeight) - 48
              ? 12
              : 0;
        if (edge) {
          parent.scrollTop += edge;
          findTarget();
        }
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => {
      window.removeEventListener("keydown", escape, true);
      cancelAnimationFrame(frame);
    };
  }, [!!preview]);
  useEffect(() => {
    if (disabled) cancel();
  }, [disabled]);

  const move = (key: string, target: string) => {
    const from = blocks.findIndex((block) => block.editorKey === key),
      to = blocks.findIndex((block) => block.editorKey === target);
    if (from < 0 || to < 0 || from === to || disabled) return;
    onChange((current) => {
      const next = [...current];
      const source = next.findIndex((block) => block.editorKey === key),
        destination = next.findIndex((block) => block.editorKey === target);
      if (source < 0 || destination < 0) return current;
      const [block] = next.splice(source, 1);
      next.splice(destination, 0, block!);
      return next;
    });
    setAnnouncement(`${blocks[from]!.type} moved to position ${to + 1} of ${blocks.length}.`);
  };
  const moveBy = (key: string, offset: number) => {
    const index = blocks.findIndex((block) => block.editorKey === key);
    const target = blocks[index + offset];
    if (target) move(key, target.editorKey);
  };
  return (
    <section className="space-y-4" aria-label="Article sections">
      <div>
        <h3 className="font-bold">Article</h3>
        <p className="mt-1 text-sm text-muted-foreground">Drag sections to change their order.</p>
      </div>
      <p id={instructions} className="sr-only">
        Drag the handle, or use the up and down arrow keys to move this section. Press Escape to
        cancel a drag.
      </p>
      <p role="status" aria-label="Article order updates" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <div ref={list} className="space-y-4">
        {blocks.map((block, index) => (
          <div
            key={block.editorKey}
            data-article-key={block.editorKey}
            className={`space-y-3 rounded-xl border bg-white p-4 transition-shadow ${preview?.key === block.editorKey ? "opacity-50" : ""} ${preview?.over === block.editorKey && preview.key !== block.editorKey ? "border-brand ring-2 ring-brand/30" : ""}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Reorder ${block.type} ${index + 1}`}
                  aria-describedby={instructions}
                  title="Drag to reorder"
                  disabled={disabled || blocks.length < 2}
                  className="inline-flex size-10 touch-none select-none items-center justify-center rounded-lg border text-brand cursor-grab active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
                  onPointerDown={(event) => {
                    if (event.button !== 0 || drag.current) return;
                    event.preventDefault();
                    event.currentTarget.focus({ preventScroll: true });
                    event.currentTarget.setPointerCapture(event.pointerId);
                    drag.current = {
                      key: block.editorKey,
                      pointerId: event.pointerId,
                      startY: event.clientY,
                      x: event.clientX,
                      y: event.clientY,
                      active: false,
                      over: block.editorKey,
                      handle: event.currentTarget,
                    };
                  }}
                  onPointerMove={(event) => {
                    const current = drag.current;
                    if (!current || current.pointerId !== event.pointerId) return;
                    current.x = event.clientX;
                    current.y = event.clientY;
                    if (!current.active && Math.abs(current.y - current.startY) >= 6) {
                      current.active = true;
                      setPreview({ key: current.key, over: current.over });
                    }
                    findTarget();
                  }}
                  onPointerUp={(event) => {
                    const current = drag.current;
                    if (!current || current.pointerId !== event.pointerId) return;
                    if (current.active) move(current.key, current.over);
                    cancel();
                  }}
                  onPointerCancel={cancel}
                  onLostPointerCapture={cancel}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                      event.preventDefault();
                      moveBy(block.editorKey, event.key === "ArrowUp" ? -1 : 1);
                    }
                  }}
                >
                  <GripVertical className="size-5" aria-hidden="true" />
                </button>
                <strong className="capitalize">
                  {block.type} {index + 1}
                </strong>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 disabled:opacity-40"
                  disabled={disabled || index === 0}
                  onClick={() => moveBy(block.editorKey, -1)}
                  aria-label={`Move ${block.type} ${index + 1} up`}
                >
                  <ArrowUp className="size-3.5" aria-hidden="true" />
                  Move up
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 disabled:opacity-40"
                  disabled={disabled || index === blocks.length - 1}
                  onClick={() => moveBy(block.editorKey, 1)}
                  aria-label={`Move ${block.type} ${index + 1} down`}
                >
                  <ArrowDown className="size-3.5" aria-hidden="true" />
                  Move down
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2 text-red-700"
                  disabled={disabled}
                  aria-label={`Remove ${block.type} ${index + 1}`}
                  onClick={() =>
                    onChange((current) =>
                      current.filter((item) => item.editorKey !== block.editorKey),
                    )
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>
            {block.type === "image" ? (
              <>
                {renderImage(block.src, (src) =>
                  onChange((current) =>
                    current.map((item) =>
                      item.editorKey === block.editorKey && item.type === "image"
                        ? { ...item, src }
                        : item,
                    ),
                  ),
                )}
                <label className="block text-sm font-semibold">
                  Image description
                  <input
                    className="commerce-input mt-2"
                    value={block.alt}
                    required
                    disabled={disabled}
                    onChange={(event) =>
                      onChange((current) =>
                        current.map((item) =>
                          item.editorKey === block.editorKey && item.type === "image"
                            ? { ...item, alt: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                </label>
              </>
            ) : (
              <textarea
                aria-label={`${block.type} ${index + 1}`}
                className="commerce-input min-h-28"
                value={block.text}
                required
                disabled={disabled}
                onChange={(event) =>
                  onChange((current) =>
                    current.map((item) =>
                      item.editorKey === block.editorKey && item.type !== "image"
                        ? { ...item, text: event.target.value }
                        : item,
                    ),
                  )
                }
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {(["paragraph", "heading", "image"] as const).map((type) => (
          <button
            className="rounded-lg border px-3 py-2 text-sm"
            key={type}
            type="button"
            disabled={disabled || blocks.length >= 100}
            onClick={() =>
              onChange((current) => [
                ...current,
                {
                  ...(type === "image" ? { type, src: "", alt: "" } : { type, text: "" }),
                  editorKey: crypto.randomUUID(),
                },
              ])
            }
          >
            Add {type}
          </button>
        ))}
      </div>
    </section>
  );
}
