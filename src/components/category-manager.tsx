import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { SearchInput } from "./search-input";
import { SectionLoading } from "./section-loading";
import { WorkspaceModal } from "./workspace-shell";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Plus, Upload, X } from "lucide-react";
import { api, send, notifyError } from "@/lib/api";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Field, Pagination, Retry } from "./account-page";
import { CategoryIcon, categoryIconOptions } from "@/components/category-icon";
import { uploadFile } from "@/lib/upload";

type Category = {
  id?: string;
  name?: string;
  icon?: string;
  icon_image?: string;
  pickProducts?: boolean;
  navigation_group?: string;
  navigation_order?: number;
  navigation_label?: string;
  top_navigation_label?: string;
  show_in_navigation?: boolean;
  show_in_top_nav?: boolean;
  subcategories?: { id: string; name: string }[];
};
type ProductRow = { id: string; name: string; category: string; image?: string };
export function CategoryManager({
  row,
  onSaved,
}: {
  row: Category;
  onSaved: (row: { id: string; name: string }) => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState(row.name ?? "");
  const [icon, setIcon] = useState(row.icon ?? "auto");
  const [iconImage, setIconImage] = useState(row.icon_image ?? "");
  const [uploadingArtwork, setUploadingArtwork] = useState(false);
  const artworkInput = useRef<HTMLInputElement>(null);
  const [subcategoryNames, setSubcategoryNames] = useState(
    () => row.subcategories?.map((subcategory) => subcategory.name) ?? [],
  );
  const [newSubcategory, setNewSubcategory] = useState("");
  const [navigationGroup, setNavigationGroup] = useState(row.navigation_group ?? "Other");
  const [navigationOrder, setNavigationOrder] = useState(row.navigation_order ?? 100);
  const [navigationLabel, setNavigationLabel] = useState(row.navigation_label ?? "");
  const [topNavigationLabel, setTopNavigationLabel] = useState(row.top_navigation_label ?? "");
  const [showInNavigation, setShowInNavigation] = useState(row.show_in_navigation ?? false);
  const [showInTopNav, setShowInTopNav] = useState(row.show_in_top_nav ?? false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0),
    [memberPage, setMemberPage] = useState(0);
  const [selected, setSelected] = useState<Map<string, string>>(new Map());
  const [draftSelected, setDraftSelected] = useState<Map<string, string>>(new Map());
  const query = useDebouncedSearch(search);
  useEffect(() => {
    setPage(0);
  }, [query]);

  const members = useQuery({
    queryKey: ["private", "category-members", row.id, row.name, memberPage],
    queryFn: () =>
      api<{ rows: ProductRow[]; more: boolean }>(
        `admin/products?page=${memberPage}&category=${encodeURIComponent(row.name!)}`,
      ),
    enabled: !!row.id,
    retry: false,
  });
  const products = useQuery({
    queryKey: ["private", "category-product-picker", page, query],
    queryFn: () =>
      api<{ rows: ProductRow[]; more: boolean }>(
        `admin/products?page=${page}&q=${encodeURIComponent(query)}`,
      ),
    enabled: picking,
    retry: false,
  });
  return (
    <>
      <form
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          try {
            const result = await send<{ id: string }>("admin/categories", {
              ...(row.id ? { id: row.id } : {}),
              name: name.trim(),
              icon,
              icon_image: iconImage,
              subcategory_names: subcategoryNames,
              product_ids: [...selected.keys()],
              navigation_group: navigationGroup,
              navigation_order: navigationOrder,
              navigation_label: navigationLabel,
              top_navigation_label: topNavigationLabel,
              show_in_navigation: showInNavigation,
              show_in_top_nav: showInTopNav,
            });
            toast.success(row.id ? "Category updated." : "Category created.");
            setSelected(new Map());
            await Promise.all([
              client.invalidateQueries({ queryKey: ["private", "product-category-options"] }),
              client.invalidateQueries({ queryKey: ["private", "category-members"] }),
              client.invalidateQueries({ queryKey: ["private", "category-product-picker"] }),
              client.invalidateQueries({ queryKey: ["private", "admin", "products"] }),
            ]);
            onSaved({ id: result.id, name: name.trim() });
          } catch (error) {
            notifyError(error);
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy} className="space-y-5">
          <Field
            label="Category name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            minLength={2}
            maxLength={80}
          />
          <section className="space-y-3">
            <h3 className="font-semibold">Subcategories</h3>
            {subcategoryNames.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {subcategoryNames.map((subcategory) => (
                  <li key={subcategory}>
                    <button
                      type="button"
                      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-brand hover:text-brand"
                      aria-label={`Remove ${subcategory}`}
                      onClick={() => setSubcategoryNames((current) => current.filter((name) => name !== subcategory))}
                    >
                      {subcategory}<X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <input
                className="commerce-input min-w-0"
                aria-label="New subcategory"
                value={newSubcategory}
                onChange={(event) => setNewSubcategory(event.target.value)}
                maxLength={80}
                placeholder="e.g. Men's vitamins"
              />
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                disabled={newSubcategory.trim().length < 2 || subcategoryNames.length >= 60}
                onClick={() => {
                  const value = newSubcategory.trim();
                  if (subcategoryNames.some((item) => item.toLowerCase() === value.toLowerCase())) {
                    toast.error("That subcategory already exists.");
                    return;
                  }
                  setSubcategoryNames((current) => [...current, value]);
                  setNewSubcategory("");
                }}
              >
                <Plus className="size-4" /> Add
              </Button>
            </div>
          </section>
          <section className="space-y-3 rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold">Shop category</h3>
            <div className="space-y-2">
              <span className="block text-sm font-semibold">Category picture</span>
              <input
                ref={artworkInput}
                type="file"
                accept="image/jpeg,image/png"
                className="sr-only"
                aria-label="Upload category picture"
                disabled={busy || uploadingArtwork}
                onChange={async (event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  setUploadingArtwork(true);
                  try {
                    const uploaded = await uploadFile<{ images: { medium: string } }>("media", file);
                    setIconImage(uploaded.images.medium);
                  } catch (error) {
                    notifyError(error);
                  } finally {
                    setUploadingArtwork(false);
                    event.currentTarget.value = "";
                  }
                }}
              />
              <div className="flex items-center gap-3">
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-brand">
                  {iconImage ? (
                    <img src={iconImage} alt="" className="size-full object-contain p-1" />
                  ) : (
                    <ImagePlus size={22} aria-hidden="true" />
                  )}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || uploadingArtwork}
                  onClick={() => artworkInput.current?.click()}
                >
                  <Upload className="size-4" />
                  {uploadingArtwork ? "Uploading…" : iconImage ? "Change picture" : "Upload picture"}
                </Button>
                {iconImage && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy || uploadingArtwork}
                    onClick={() => setIconImage("")}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
            <div className="block text-sm font-semibold">
              Category icon
              <Select
                value={icon}
                onValueChange={setIcon}
              >
                <SelectTrigger className="commerce-input mt-2 h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {categoryIconOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value} className="py-2.5">
                      <span className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand">
                          <CategoryIcon category={name} icon={option.value} size={18} />
                        </span>
                        <span>{option.label}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </section>
          <section className="space-y-3 rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold">Store navigation</h3>
            <label className="block text-sm font-semibold">
              Group in All products
              <select
                className="commerce-input mt-2"
                value={navigationGroup}
                onChange={(e) => setNavigationGroup(e.target.value)}
              >
                <option>Medicines &amp; health</option>
                <option>Beauty &amp; everyday care</option>
                <option>Other</option>
              </select>
            </label>
            <Field
              label="Name shown in All products"
              value={navigationLabel}
              maxLength={80}
              onChange={(e) => setNavigationLabel(e.target.value)}
              placeholder={name || "Category name"}
            />
            <Field
              label="Display order"
              type="number"
              min={0}
              max={999}
              value={String(navigationOrder)}
              onChange={(e) => setNavigationOrder(Number(e.target.value))}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showInNavigation}
                onChange={(e) => setShowInNavigation(e.target.checked)}
              />{" "}
              Show in All products menu
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showInTopNav}
                onChange={(e) => {
                  setShowInTopNav(e.target.checked);
                  if (e.target.checked) setShowInNavigation(true);
                }}
              />{" "}
              Also show in main navigation
            </label>
            {showInTopNav && (
              <Field
                label="Name shown in main navigation"
                value={topNavigationLabel}
                maxLength={50}
                onChange={(e) => setTopNavigationLabel(e.target.value)}
                placeholder={navigationLabel || name || "Category name"}
              />
            )}
          </section>
          {row.id && (
            <section className="space-y-3">
              <h3 className="font-semibold">Products in this category</h3>
              {members.isPending && <SectionLoading label="Loading products" compact />}
              {members.error && (
                <Retry error={members.error} retry={() => void members.refetch()} />
              )}
              {members.data?.rows.length === 0 && (
                <p className="text-sm text-muted-foreground">No products assigned yet.</p>
              )}
              <ul className="divide-y">
                {members.data?.rows.map((product) => (
                  <li
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                    key={product.id}
                  >
                    <span className="min-w-0 break-words">{product.name}</span>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-9 shrink-0 px-3 text-xs"
                      disabled={busy}
                      aria-label={`Remove ${product.name} from category`}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const result = await send<{ message: string }>(
                            "admin/actions/remove-category-product",
                            { id: product.id, category: row.name },
                          );
                          toast.success(result.message);
                          await Promise.all([
                            members.refetch(),
                            client.invalidateQueries({
                              queryKey: ["private", "category-product-picker"],
                            }),
                            client.invalidateQueries({
                              queryKey: ["private", "admin", "products"],
                            }),
                            client.invalidateQueries({
                              queryKey: ["private", "product-category-options"],
                            }),
                          ]);
                        } catch (error) {
                          notifyError(error);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <X className="size-4" aria-hidden="true" />
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
              {members.data && (memberPage > 0 || members.data.more) && (
                <Pagination page={memberPage} more={members.data.more} onChange={setMemberPage} />
              )}
            </section>
          )}
          {selected.size > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">{selected.size} selected</p>
              <div className="flex flex-wrap gap-2">
                {[...selected].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className="max-w-full rounded-lg bg-secondary px-3 py-1 text-left text-xs"
                    aria-label={`Unselect ${label}`}
                    onClick={() =>
                      setSelected((current) => {
                        const next = new Map(current);
                        next.delete(id);
                        return next;
                      })
                    }
                  >
                    {label} ×
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 border-t pt-5">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 h-auto whitespace-normal text-left"
              onClick={() => {
                setDraftSelected(new Map(selected));
                setPicking(true);
              }}
              aria-expanded={picking}
            >
              <Plus className="size-4" />
              Add products to category
            </Button>
            <Button
              className="min-h-11 h-auto"
              type="submit"
              disabled={busy || products.isFetching}
            >
              {busy ? "Saving…" : row.id ? "Save category" : "Create category"}
            </Button>
          </div>
        </fieldset>
      </form>
      <WorkspaceModal
        open={picking}
        onClose={() => setPicking(false)}
        title="Add products to category"
        size="medium"
      >
        <section className="space-y-3 rounded-xl border bg-secondary/30 p-3">
          <label className="block text-sm font-semibold">
            Find products
            <SearchInput
              type="search"
              className="commerce-input mt-2"
              value={search}
              onValueChange={setSearch}
              placeholder="Search product names"
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Selected products will move into this category when you save.
          </p>
          {products.isPending && <SectionLoading label="Loading products" compact />}
          {products.error && <Retry error={products.error} retry={() => void products.refetch()} />}
          <ul className="max-h-64 divide-y overflow-y-auto">
            {products.data?.rows.map((product) => {
              const assigned = !!row.id && product.category === row.name;
              return (
                <li key={product.id}>
                  <label className="flex cursor-pointer items-center gap-3 py-3 text-sm">
                    <input
                      type="checkbox"
                      aria-label={`Add ${product.name} to category`}
                      checked={assigned || draftSelected.has(product.id)}
                      disabled={assigned}
                      onChange={(event) => {
                        if (event.target.checked && draftSelected.size >= 500) {
                          toast.error("Save these products before adding more.");
                          return;
                        }
                        setDraftSelected((current) => {
                          const next = new Map(current);
                          if (event.target.checked) next.set(product.id, product.name);
                          else next.delete(product.id);
                          return next;
                        });
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block break-words font-semibold">{product.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {assigned ? "Already in this category" : product.category}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {products.data?.rows.length === 0 && <p className="text-sm">No products found.</p>}
          {products.data && (page > 0 || products.data.more) && (
            <Pagination page={page} more={products.data.more} onChange={setPage} />
          )}
        </section>

        <div className="flex gap-3">
          <Button
            type="button"
            onClick={() => {
              setSelected(new Map(draftSelected));
              setPicking(false);
            }}
          >
            Add selected products ({draftSelected.size})
          </Button>
          <Button type="button" variant="outline" onClick={() => setPicking(false)}>
            Cancel
          </Button>
        </div>
      </WorkspaceModal>
    </>
  );
}
