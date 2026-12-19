"use client";

/**
 * Package management for the manager's own packages: create, edit,
 * publish/unpublish, delete - plus the embedded menu items (add, edit,
 * remove individual dishes inside a package).
 *
 * Everything is sent to the backend (POST/PUT /api/packages); the
 * server validates names, prices, categories and menu items, and the
 * ownership check (own packages only) happens there too. The whole
 * menuItems array is sent on save - the backend replaces it in one
 * validated write.
 */
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useManagerPackages } from "@/hooks/use-manager";
import {
  createManagerPackage,
  deleteManagerPackage,
  updateManagerPackage,
  type PackageInput,
} from "@/lib/manager-api";
import {
  CATEGORY_LABELS,
  type CateringPackage,
  type MenuItem,
  type PackageCategory,
} from "@/lib/packages-api";
import { formatMoney } from "@/lib/booking-utils";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const EMPTY_ITEM: MenuItem = { name: "", description: "", category: "" };

interface FormState {
  name: string;
  description: string;
  category: PackageCategory;
  image: string;
  pricePerPerson: string;
  minimumGuests: string;
  additionalInformation: string;
  isPublished: boolean;
  menuItems: MenuItem[];
}

const DEFAULT_IMAGE = "/images/package-wedding.jpg";

function newForm(): FormState {
  return {
    name: "",
    description: "",
    category: "wedding",
    image: DEFAULT_IMAGE,
    pricePerPerson: "",
    minimumGuests: "10",
    additionalInformation: "",
    isPublished: true,
    menuItems: [{ ...EMPTY_ITEM }],
  };
}

function formFrom(pkg: CateringPackage): FormState {
  return {
    name: pkg.name,
    description: pkg.description,
    category: pkg.category,
    image: pkg.image || DEFAULT_IMAGE,
    pricePerPerson: String(pkg.pricePerPerson),
    minimumGuests: String(pkg.minimumGuests ?? pkg.minGuests),
    additionalInformation: pkg.additionalInformation ?? "",
    isPublished: pkg.isPublished !== false,
    menuItems:
      pkg.menuItems && pkg.menuItems.length > 0
        ? pkg.menuItems.map((item) => ({ ...item }))
        : [{ ...EMPTY_ITEM }],
  };
}

/** Client-side mirror of the backend rules (the server still validates). */
function validate(form: FormState): string[] {
  const errors: string[] = [];
  const name = form.name.trim();
  const description = form.description.trim();

  if (name.length < 2 || name.length > 100) {
    errors.push("Package name must be between 2 and 100 characters.");
  }
  if (description.length < 10 || description.length > 2000) {
    errors.push("Description must be between 10 and 2000 characters.");
  }
  if (!form.image.trim()) {
    errors.push("Image path is required.");
  }
  const price = Number(form.pricePerPerson);
  if (!Number.isFinite(price) || price < 0) {
    errors.push("Price per person must be 0 or more.");
  }
  const guests = Number(form.minimumGuests);
  if (!Number.isFinite(guests) || guests < 1) {
    errors.push("Minimum guests must be at least 1.");
  }
  if (form.menuItems.length === 0) {
    errors.push("Add at least one menu item.");
  }
  form.menuItems.forEach((item, i) => {
    if (item.name.trim().length < 2 || item.name.trim().length > 100) {
      errors.push(`Menu item ${i + 1}: name must be 2-100 characters.`);
    }
    if (item.description.trim().length < 5 || item.description.trim().length > 1000) {
      errors.push(`Menu item ${i + 1}: description must be 5-1000 characters.`);
    }
    if (item.category.trim().length < 2 || item.category.trim().length > 50) {
      errors.push(`Menu item ${i + 1}: category must be 2-50 characters.`);
    }
  });

  return errors;
}

export function ManagerPackagesSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading packages">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-64 rounded-2xl" />
      <span className="sr-only">Loading packages</span>
    </div>
  );
}

export default function ManagerPackages() {
  const { data: packages, loading, error, reload } = useManagerPackages();

  const [dialog, setDialog] = useState<{
    mode: "create" | "edit";
    pkg: CateringPackage | null;
  } | null>(null);
  const [form, setForm] = useState<FormState>(newForm);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CateringPackage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setForm(newForm());
    setErrors([]);
    setDialog({ mode: "create", pkg: null });
  };

  const openEdit = (pkg: CateringPackage) => {
    setForm(formFrom(pkg));
    setErrors([]);
    setDialog({ mode: "edit", pkg });
  };

  const closeDialog = () => {
    if (busy) return;
    setDialog(null);
    setErrors([]);
  };

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setItemField = (index: number, patch: Partial<MenuItem>) =>
    setForm((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((item, i) =>
        i === index ? { ...item, ...patch } : item
      ),
    }));

  const addItem = () =>
    setForm((prev) => ({ ...prev, menuItems: [...prev.menuItems, { ...EMPTY_ITEM }] }));

  const removeItem = (index: number) =>
    setForm((prev) => ({
      ...prev,
      menuItems: prev.menuItems.filter((_, i) => i !== index),
    }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog || busy) return;

    const problems = validate(form);
    if (problems.length > 0) {
      setErrors(problems);
      return;
    }
    setErrors([]);
    setBusy(true);

    const payload: PackageInput = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      image: form.image.trim(),
      pricePerPerson: Number(form.pricePerPerson),
      minimumGuests: Number(form.minimumGuests),
      menuItems: form.menuItems.map((item) => ({
        name: item.name.trim(),
        description: item.description.trim(),
        category: item.category.trim(),
        image: (item.image ?? "").trim(),
      })),
      additionalInformation: form.additionalInformation.trim(),
      isPublished: form.isPublished,
    };

    try {
      if (dialog.mode === "create") {
        await createManagerPackage(payload);
        toast.add({
          type: "success",
          title: "Package created",
          description: `${payload.name} has been added to your packages.`,
        });
      } else if (dialog.pkg) {
        await updateManagerPackage(dialog.pkg._id, payload);
        toast.add({
          type: "success",
          title: "Package updated",
          description: `${payload.name} has been saved.`,
        });
      }
      setDialog(null);
      reload();
    } catch (err) {
      toast.add({
        type: "error",
        title: dialog.mode === "create" ? "Couldn't create package" : "Couldn't save package",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteManagerPackage(deleteTarget._id);
      toast.add({
        type: "success",
        title: "Package deleted",
        description: `${deleteTarget.name} has been removed.`,
      });
      setDeleteTarget(null);
      reload();
    } catch (err) {
      toast.add({
        type: "error",
        title: "Couldn't delete package",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <ManagerPackagesSkeleton />;

  if (error) {
    return (
      <ErrorState
        title="Couldn't load your packages"
        message={error}
        onRetry={reload}
      />
    );
  }

  const list = packages ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-heading sm:text-3xl">
            Packages
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {list.length} package{list.length === 1 ? "" : "s"} in your catalogue
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 size-4" aria-hidden />
          New package
        </Button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No packages yet"
          message="Create your first catering package - you can add menu items to it right away."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Package</TableHead>
                <TableHead className="hidden sm:table-cell">Price / person</TableHead>
                <TableHead className="hidden md:table-cell">Min. guests</TableHead>
                <TableHead className="hidden md:table-cell">Menu items</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((pkg) => (
                <TableRow key={pkg._id}>
                  <TableCell>
                    <p className="font-medium text-heading">{pkg.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {CATEGORY_LABELS[pkg.category] ?? pkg.category}
                      <span className="sm:hidden">
                        {" · "}
                        {formatMoney(pkg.pricePerPerson)}/person
                      </span>
                    </p>
                  </TableCell>
                  <TableCell className="hidden font-medium sm:table-cell">
                    {formatMoney(pkg.pricePerPerson)}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {pkg.minimumGuests ?? pkg.minGuests}+
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {pkg.menuItems?.length ?? 0}
                  </TableCell>
                  <TableCell>
                    {pkg.isPublished !== false ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      >
                        Published
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-amber-200 bg-amber-50 text-amber-700"
                      >
                        Draft
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(pkg)}
                        aria-label={`Edit ${pkg.name}`}
                      >
                        <Pencil className="mr-1 size-3.5" aria-hidden />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(pkg)}
                        aria-label={`Delete ${pkg.name}`}
                      >
                        <Trash2 className="mr-1 size-3.5" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create / edit package (incl. menu items) */}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {dialog?.mode === "create" ? "New package" : "Edit package"}
            </DialogTitle>
            <DialogDescription>
              {dialog?.mode === "create"
                ? "Add a catering package to your catalogue. You can manage its menu items here."
                : "Update the package details and its menu items. Changes are visible on the website once published."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
              {errors.length > 0 ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
                >
                  <p className="font-medium">Please fix the following:</p>
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    {errors.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="pkg-name">Package name</Label>
                  <Input
                    id="pkg-name"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                    placeholder="e.g. Royal Wedding Feast"
                    maxLength={100}
                    required
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="pkg-description">Description</Label>
                  <Textarea
                    id="pkg-description"
                    value={form.description}
                    onChange={(e) => setField("description", e.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder="What does this package offer?"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pkg-category">Category</Label>
                  <NativeSelect
                    id="pkg-category"
                    className="w-full"
                    value={form.category}
                    onChange={(e) =>
                      setField("category", e.target.value as PackageCategory)
                    }
                  >
                    {(Object.keys(CATEGORY_LABELS) as PackageCategory[]).map(
                      (category) => (
                        <NativeSelectOption key={category} value={category}>
                          {CATEGORY_LABELS[category]}
                        </NativeSelectOption>
                      )
                    )}
                  </NativeSelect>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pkg-image">Image path</Label>
                  <Input
                    id="pkg-image"
                    value={form.image}
                    onChange={(e) => setField("image", e.target.value)}
                    placeholder="/images/package-wedding.jpg"
                    maxLength={300}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pkg-price">Price per person (৳)</Label>
                  <Input
                    id="pkg-price"
                    type="number"
                    min={0}
                    step="1"
                    value={form.pricePerPerson}
                    onChange={(e) => setField("pricePerPerson", e.target.value)}
                    placeholder="60"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pkg-guests">Minimum guests</Label>
                  <Input
                    id="pkg-guests"
                    type="number"
                    min={1}
                    step="1"
                    value={form.minimumGuests}
                    onChange={(e) => setField("minimumGuests", e.target.value)}
                    placeholder="10"
                    required
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="pkg-info">Additional information (optional)</Label>
                  <Textarea
                    id="pkg-info"
                    value={form.additionalInformation}
                    onChange={(e) =>
                      setField("additionalInformation", e.target.value)
                    }
                    rows={2}
                    maxLength={2000}
                    placeholder="Serving time, dietary notes, setup details…"
                  />
                </div>

                <div className="flex items-center gap-3 sm:col-span-2">
                  <Switch
                    id="pkg-published"
                    checked={form.isPublished}
                    onCheckedChange={(checked) =>
                      setField("isPublished", Boolean(checked))
                    }
                  />
                  <Label htmlFor="pkg-published" className="mb-0 cursor-pointer">
                    Published
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {form.isPublished
                        ? "Visible on the website"
                        : "Hidden draft"}
                    </span>
                  </Label>
                </div>
              </div>

              {/* --- menu items --- */}
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-heading">Menu items</p>
                    <p className="text-xs text-muted-foreground">
                      Dishes included in this package (at least one).
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addItem}>
                    <Plus className="mr-1 size-3.5" aria-hidden />
                    Add item
                  </Button>
                </div>

                {form.menuItems.map((item, index) => (
                  <div
                    key={index}
                    className="space-y-2 rounded-xl border border-border bg-muted/30 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Item {index + 1}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={form.menuItems.length === 1}
                        onClick={() => removeItem(index)}
                        aria-label={`Remove menu item ${index + 1}`}
                      >
                        <Trash2 className="mr-1 size-3.5" aria-hidden />
                        Remove
                      </Button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        value={item.name}
                        onChange={(e) =>
                          setItemField(index, { name: e.target.value })
                        }
                        placeholder="Dish name (e.g. Spring Rolls)"
                        maxLength={100}
                        aria-label={`Menu item ${index + 1} name`}
                        required
                      />
                      <Input
                        value={item.category}
                        onChange={(e) =>
                          setItemField(index, { category: e.target.value })
                        }
                        placeholder="Course (e.g. Starter)"
                        maxLength={50}
                        aria-label={`Menu item ${index + 1} category`}
                        required
                      />
                    </div>
                    <Textarea
                      value={item.description}
                      onChange={(e) =>
                        setItemField(index, { description: e.target.value })
                      }
                      rows={2}
                      maxLength={1000}
                      placeholder="Short description of the dish"
                      aria-label={`Menu item ${index + 1} description`}
                      required
                    />
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={closeDialog}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Saving…"
                  : dialog?.mode === "create"
                    ? "Create package"
                    : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this package?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `${deleteTarget.name} will be permanently removed from your catalogue. Existing bookings keep their history.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Keep package
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Deleting…" : "Yes, delete it"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
