import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ImagePlus, Plus, Trash2, Upload } from 'lucide-react';
import { BrandImage } from '../../components/common/BrandImage';
import { ColorSwatch } from '../../components/common/ColorSwatch';
import { MediaPickerModal } from '../../components/common/MediaPickerModal';
import { ButtonLoader, PageLoader } from '../../components/common/ZevranoLoader';
import { FOCAL_PRESET_OPTIONS } from '../../data/assets';
import { mapProduct, useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { adminApi } from '../../services/admin.service';
import { getErrorMessage } from '../../services/api';
import { uploadImageFile } from '../../utils/imageUpload';
import {
  ALL_SIZES,
  type ImageFocalPreset,
  type ProductColor,
  type ProductMedia,
  type ProductVariant,
  type SizeCode,
} from '../../types';
import { cn, slugify } from '../../utils/format';

/* ---------- Design classes (black & white) ---------- */
const field =
  'w-full min-h-11 rounded-none border border-neutral-300 bg-white px-3 py-2.5 text-sm text-black outline-none hover:border-black focus:border-black focus:ring-1 focus:ring-black';
const cellField =
  'border border-neutral-300 bg-white px-2 py-1.5 font-mono text-xs text-black outline-none focus:border-black focus:ring-1 focus:ring-black';
const panel = 'bg-white';
const panelHead = 'bg-black px-5 py-3.5 font-display text-base font-semibold text-white';
const labelCls = 'mb-1.5 block text-xs font-semibold text-black';
const errorCls = 'mt-1 text-xs font-semibold text-black';
const outlineBtn =
  'inline-flex h-10 items-center justify-center gap-1.5 border border-black bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white';

const productSchema = z.object({
  title: z.string().trim().min(2, 'Product title is required.'),
  slug: z.string().trim().optional(),
  description: z.string().trim().min(10, 'Add a clear product description.'),
  categoryId: z.string().min(1, 'Select a category.'),
  department: z.enum(['men', 'women', 'unisex']),
  price: z.coerce.number().min(100, 'Enter a valid price.'),
  salePrice: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
  discountActive: z.boolean().default(false),
  discountType: z.enum(['', 'percentage', 'fixed']).default(''),
  discountValue: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
  skuPrefix: z.string().trim().min(2, 'SKU prefix is required.'),
  fabric: z.string().trim().min(2, 'Enter fabric composition.'),
  fit: z.string().trim().min(2, 'Enter fit silhouette.'),
  status: z.enum(['active', 'draft', 'archived']),
  featured: z.boolean(),
  newArrival: z.boolean(),
  displayOrder: z.coerce.number().min(1).default(1),
  sizeGuideId: z.string().optional(),
  detailsText: z.string().optional(),
  careText: z.string().optional(),
});

type FormValues = z.infer<typeof productSchema>;

function syncVariants(
  prefix: string,
  colors: ProductColor[],
  sizes: SizeCode[],
  existing: ProductVariant[]
): ProductVariant[] {
  const cleanPrefix = (prefix || 'MZV').trim().toUpperCase();
  const next: ProductVariant[] = [];
  for (const color of colors) {
    const code = color.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'CLR';
    for (const size of sizes) {
      const prev = existing.find((v) => v.color === color.name && v.size === size);
      next.push(
        prev ?? {
          id: `${cleanPrefix}-${code}-${size}`.toLowerCase(),
          color: color.name,
          size,
          sku: `${cleanPrefix}-${code}-${size}`,
          stock: 10,
        }
      );
    }
  }
  return next;
}

export function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const sizeGuides = useCatalogStore((s) => s.sizeGuides);
  const addProduct = useCatalogStore((s) => s.addProduct);
  const updateProduct = useCatalogStore((s) => s.updateProduct);
  const settings = useCmsStore((s) => s.settings);
  const loadMedia = useCmsStore((s) => s.loadMedia);
  const pushToast = useShopStore((s) => s.pushToast);

  const storeProduct = isEdit ? products.find((p) => p.id === id) : undefined;
  const [fetchedProduct, setFetchedProduct] = useState<any | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(Boolean(isEdit && !storeProduct));
  const existingProduct = storeProduct ?? fetchedProduct;

  const activeCategories = categories
    .filter((c) => !c.archived)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const [images, setImages] = useState<ProductMedia[]>(existingProduct?.images ?? []);
  const [colors, setColors] = useState<ProductColor[]>(
    existingProduct?.colors ?? [{ name: 'Obsidian', hex: '#171717', imageIndex: 0 }]
  );
  const [sizes, setSizes] = useState<SizeCode[]>(
    existingProduct?.sizes ?? ['S', 'M', 'L', 'XL']
  );
  const [variants, setVariants] = useState<ProductVariant[]>(
    existingProduct?.variants ??
      syncVariants('MZV-NEW', [{ name: 'Obsidian', hex: '#171717' }], ['S', 'M', 'L', 'XL'], [])
  );

  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#626B55');
  const [mediaTargetIdx, setMediaTargetIdx] = useState<number | 'add' | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const galleryUploadRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(productSchema) as never,
    defaultValues: existingProduct
      ? {
          title: existingProduct.title,
          slug: existingProduct.slug,
          description: existingProduct.description,
          categoryId: existingProduct.categoryId,
          department: existingProduct.department,
          price: existingProduct.price,
          salePrice: existingProduct.salePrice ?? '',
          discountActive: Boolean(existingProduct.discountActive),
          discountType: existingProduct.discountType ?? '',
          discountValue: existingProduct.discountValue ?? '',
          skuPrefix: existingProduct.skuPrefix,
          fabric: existingProduct.fabric,
          fit: existingProduct.fit,
          status: existingProduct.status,
          featured: existingProduct.featured,
          newArrival: existingProduct.newArrival,
          displayOrder: existingProduct.displayOrder,
          sizeGuideId: existingProduct.sizeGuideId ?? sizeGuides[0]?.id ?? '',
          detailsText: existingProduct.details.join('\n'),
          careText: existingProduct.care.join('\n'),
        }
      : {
          title: '',
          slug: '',
          description: '',
          categoryId:
            activeCategories.find((c) => c.slug !== 'men' && c.slug !== 'women')?.id ??
            activeCategories[0]?.id ??
            '',
          department: 'unisex',
          price: 4500,
          salePrice: '',
          discountActive: false,
          discountType: '',
          discountValue: '',
          skuPrefix: `MZV-P${products.length + 1}`,
          fabric: '280 GSM Combed Cotton',
          fit: 'Relaxed Boxy',
          status: 'active',
          featured: false,
          newArrival: true,
          displayOrder: products.length + 1,
          sizeGuideId: sizeGuides[0]?.id ?? '',
          detailsText: '100% combed cotton\nRelaxed contemporary silhouette\nTonal stitching',
          careText: 'Machine wash cold inside out\nDo not tumble dry\nDry flat in shade',
        },
  });

  const skuPrefix = watch('skuPrefix');
  const selectedCatId = watch('categoryId');
  const watchPrice = Number(watch('price') || 0);
  const watchSalePrice = watch('salePrice');
  const watchDiscountActive = Boolean(watch('discountActive'));
  const watchDiscountType = watch('discountType');
  const watchDiscountValue = watch('discountValue');

  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const previewFinalPrice = (() => {
    const base = round2(Math.max(0, watchPrice));
    const sp = watchSalePrice === '' || watchSalePrice === undefined ? null : Number(watchSalePrice);
    if (sp !== null && Number.isFinite(sp) && sp >= 0 && sp < base) return round2(sp);
    if (watchDiscountActive && watchDiscountType && watchDiscountValue !== '' && watchDiscountValue !== undefined) {
      const val = Number(watchDiscountValue);
      if (watchDiscountType === 'percentage' && val > 0 && val <= 100) {
        return round2(Math.max(0, base - (base * val) / 100));
      }
      if (watchDiscountType === 'fixed' && val > 0 && val <= base) {
        return round2(Math.max(0, base - val));
      }
    }
    return base;
  })();
  const previewDiscountPct =
    watchPrice > 0 && previewFinalPrice < watchPrice
      ? Math.round(((watchPrice - previewFinalPrice) / watchPrice) * 100)
      : 0;

  useEffect(() => {
    if (!isEdit || !id || storeProduct) {
      setLoadingProduct(false);
      return;
    }
    let active = true;
    setLoadingProduct(true);
    adminApi
      .getProductByIdOrSlug(id)
      .then((item) => {
        if (!active || !item) return;
        const mapped = mapProduct(item);
        setFetchedProduct(mapped);
        setImages(mapped.images || []);
        setColors(mapped.colors?.length ? mapped.colors : [{ name: 'Obsidian', hex: '#171717', imageIndex: 0 }]);
        setSizes(mapped.sizes?.length ? mapped.sizes : ['S', 'M', 'L', 'XL']);
        setVariants(mapped.variants || []);
        reset({
          title: mapped.title,
          slug: mapped.slug,
          description: mapped.description,
          categoryId: mapped.categoryId,
          department: mapped.department,
          price: mapped.price,
          salePrice: mapped.salePrice ?? '',
          discountActive: Boolean(mapped.discountActive),
          discountType: mapped.discountType ?? '',
          discountValue: mapped.discountValue ?? '',
          skuPrefix: mapped.skuPrefix,
          fabric: mapped.fabric,
          fit: mapped.fit,
          status: mapped.status,
          featured: mapped.featured,
          newArrival: mapped.newArrival,
          displayOrder: mapped.displayOrder,
          sizeGuideId: mapped.sizeGuideId ?? sizeGuides[0]?.id ?? '',
          detailsText: mapped.details.join('\n'),
          careText: mapped.care.join('\n'),
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProduct(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, id, storeProduct, reset, sizeGuides]);

  useEffect(() => {
    if (!isEdit && !selectedCatId && activeCategories.length > 0) {
      const firstCat = activeCategories.find((c) => c.slug !== 'men' && c.slug !== 'women') ?? activeCategories[0];
      if (firstCat) {
        reset((prev) => ({ ...prev, categoryId: firstCat.id }));
      }
    }
  }, [isEdit, selectedCatId, activeCategories, reset]);

  useEffect(() => {
    setVariants((prev) => syncVariants(skuPrefix, colors, sizes, prev));
  }, [colors, sizes, skuPrefix]);

  if (loadingProduct) {
    return <div className="p-10 text-center text-sm text-black">Loading product…</div>;
  }

  if (isEdit && !existingProduct) {
    return (
      <div className="border border-black p-10 text-center">
        <p className="text-sm text-black">Product not found.</p>
        <Link to="/admin/products" className="mt-3 inline-block text-xs underline">
          Back to Products
        </Link>
      </div>
    );
  }

  const toggleSize = (size: SizeCode) => {
    setSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const handleAddColor = () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    if (colors.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    setColors((prev) => [...prev, { name: trimmed, hex: newColorHex, imageIndex: 0 }]);
    setNewColorName('');
  };

  const handleRemoveColor = (name: string) => {
    setColors((prev) => prev.filter((c) => c.name !== name));
  };

  const updateVariantField = (idx: number, patch: Partial<ProductVariant>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const handleDirectGalleryUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      setUploadingImg(true);
      for (const file of Array.from(files)) {
        const uploaded = await uploadImageFile(file, {
          category: 'product',
          folder: 'zevrano/products',
          alt: file.name,
        });
        setImages((prev) => [
          ...prev,
          { url: uploaded.url, alt: file.name, publicId: uploaded.publicId || '', preset: 'top' } as any,
        ]);
      }
      await loadMedia().catch(() => {});
      pushToast('Uploaded image(s) to Cloudinary.', 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to upload product image.'), 'error');
    } finally {
      setUploadingImg(false);
      if (galleryUploadRef.current) galleryUploadRef.current.value = '';
    }
  };

  const onSubmit = async (values: FormValues) => {
    setFormError('');
    if (images.length === 0) {
      setFormError('Add at least one product image.');
      return;
    }
    if (colors.length === 0 || sizes.length === 0) {
      setFormError('Select at least one color and one size.');
      return;
    }

    const regularPrice = Number(values.price);
    if (!Number.isFinite(regularPrice) || regularPrice < 0) {
      setFormError('Price must be a finite, non-negative number.');
      return;
    }
    for (const variant of variants) {
      const variantPrice = variant.price == null ? regularPrice : Number(variant.price);
      const variantSalePrice = variant.salePrice == null ? null : Number(variant.salePrice);
      if (!Number.isFinite(variantPrice) || variantPrice < 0) {
        setFormError(`Variant price for ${variant.sku} must be a finite, non-negative number.`);
        return;
      }
      if (
        variantSalePrice !== null &&
        (!Number.isFinite(variantSalePrice) ||
          variantSalePrice < 0 ||
          variantSalePrice > variantPrice)
      ) {
        setFormError(`Variant sale price for ${variant.sku} must be a finite, non-negative number no greater than its price.`);
        return;
      }
    }
    const parsedSale =
      values.salePrice === '' || values.salePrice === undefined || Number(values.salePrice) <= 0
        ? null
        : Number(values.salePrice);
    if (parsedSale !== null && parsedSale >= regularPrice) {
      setFormError('Sale price must be lower than the regular price.');
      return;
    }

    const discountType = values.discountActive && values.discountType ? values.discountType : null;
    const discountValue =
      discountType && values.discountValue !== '' && values.discountValue !== undefined
        ? Number(values.discountValue)
        : null;
    if (discountType === 'percentage' && discountValue !== null && (discountValue < 0 || discountValue > 100)) {
      setFormError('Percentage discount must be between 0 and 100.');
      return;
    }
    if (discountType === 'fixed' && discountValue !== null && (discountValue < 0 || discountValue > regularPrice)) {
      setFormError('Fixed discount cannot exceed the regular price.');
      return;
    }

    const payload = {
      title: values.title,
      slug: values.slug ? slugify(values.slug) : slugify(values.title),
      description: values.description,
      categoryId: values.categoryId,
      department: values.department,
      price: regularPrice,
      salePrice: parsedSale,
      discountActive: Boolean(values.discountActive && discountType),
      discountType,
      discountValue,
      images,
      colors,
      sizes: ALL_SIZES.filter((s) => sizes.includes(s)),
      variants,
      skuPrefix: values.skuPrefix.trim().toUpperCase(),
      fabric: values.fabric,
      fit: values.fit,
      garmentType: existingProduct?.garmentType ?? ('tshirt' as const),
      status: values.status,
      featured: values.featured,
      newArrival: values.newArrival,
      displayOrder: Number(values.displayOrder) || 1,
      sizeGuideId: values.sizeGuideId || undefined,
      details: (values.detailsText ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      care: (values.careText ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    };

    try {
      setSaving(true);
      if (isEdit && existingProduct) {
        await updateProduct(existingProduct.id, payload);
        pushToast(`Saved "${payload.title}".`);
      } else {
        await addProduct(payload);
        pushToast(`Created "${payload.title}".`, 'olive');
      }
      navigate('/admin/products');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to save product.');
      setFormError(msg);
      pushToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (isEdit && loadingProduct && !existingProduct) {
    return <PageLoader variant="panel" delayMs={80} label="Loading Product Record" />;
  }

  return (
    <div className="space-y-6 text-black">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-black pb-4">
        <div>
          <Link to="/admin/products" className="text-xs font-medium underline-offset-4 hover:underline">
            &larr; Back to Products
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">
            {isEdit ? `Edit: ${existingProduct?.title}` : 'Add Product'}
          </h1>
        </div>
        {isEdit && existingProduct && (
          <Link to={`/product/${existingProduct.slug}`} className={outlineBtn}>
            Preview on Storefront
          </Link>
        )}
      </div>

      {formError && (
        <div role="alert" className="border-2 border-black px-4 py-3 text-sm font-semibold">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left main column */}
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <section className={panel}>
            <h2 className={panelHead}>Basic Information</h2>
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Product Title</label>
                <input className={field} {...register('title')} />
                {errors.title && <p className={errorCls}>{errors.title.message}</p>}
              </div>
              <div>
                <label className={labelCls}>URL Slug (optional)</label>
                <input className={cn(field, 'font-mono')} placeholder="auto-generated" {...register('slug')} />
              </div>
              <div>
                <label className={labelCls}>SKU Prefix</label>
                <input className={cn(field, 'font-mono uppercase')} {...register('skuPrefix')} />
                {errors.skuPrefix && <p className={errorCls}>{errors.skuPrefix.message}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Description</label>
                <textarea rows={4} className={cn(field, 'resize-y')} {...register('description')} />
                {errors.description && <p className={errorCls}>{errors.description.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Fabric</label>
                <input className={field} {...register('fabric')} />
              </div>
              <div>
                <label className={labelCls}>Fit</label>
                <input className={field} {...register('fit')} />
              </div>
              <div>
                <label className={labelCls}>Details (one per line)</label>
                <textarea rows={4} className={cn(field, 'resize-y')} {...register('detailsText')} />
              </div>
              <div>
                <label className={labelCls}>Care Instructions (one per line)</label>
                <textarea rows={4} className={cn(field, 'resize-y')} {...register('careText')} />
              </div>
            </div>
          </section>

          {/* Media gallery */}
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-5 py-3">
              <h2 className="font-display text-base font-semibold">Product Gallery</h2>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={galleryUploadRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleDirectGalleryUpload(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploadingImg}
                  onClick={() => galleryUploadRef.current?.click()}
                  className="inline-flex h-10 items-center gap-1.5 border border-black bg-black px-4 text-xs font-semibold text-white hover:bg-white hover:text-black disabled:opacity-50"
                >
                  <ButtonLoader loading={uploadingImg} loadingText="Uploading…">
                    <span className="inline-flex items-center gap-1.5">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload to Cloudinary</span>
                    </span>
                  </ButtonLoader>
                </button>
                <button type="button" onClick={() => setMediaTargetIdx('add')} className={outlineBtn}>
                  <ImagePlus className="h-3.5 w-3.5" />
                  Media Library
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
              {images.map((img, idx) => (
                <div key={`${img.url}-${idx}`} className="space-y-2 border border-neutral-300 p-2 hover:border-black">
                  <div className="relative aspect-[3/4] overflow-hidden bg-neutral-100">
                    <BrandImage src={img.url} alt={img.alt} preset={img.preset ?? 'center'} />
                    {idx === 0 && (
                      <span className="absolute left-0 top-0 bg-black px-2 py-1 text-[11px] font-semibold text-white">
                        Primary
                      </span>
                    )}
                  </div>
                  <select
                    value={img.preset ?? 'center'}
                    onChange={(e) =>
                      setImages((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, preset: e.target.value as ImageFocalPreset } : m
                        )
                      )
                    }
                    className={cn(cellField, 'w-full')}
                    aria-label="Image crop framing"
                  >
                    {FOCAL_PRESET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <button type="button" onClick={() => setMediaTargetIdx(idx)} className="underline underline-offset-2">
                      Replace
                    </button>
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="underline underline-offset-2"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {images.length === 0 && (
                <p className="col-span-full border border-dashed border-black p-8 text-center text-sm">
                  No images yet. Upload one or pick from the Media Library.
                </p>
              )}
            </div>
          </section>

          {/* Colors, Sizes & Variant Stock */}
          <section className={panel}>
            <h2 className={panelHead}>Colors, Sizes &amp; Variant Inventory</h2>
            <div className="space-y-6 p-5">
              <div>
                <p className={labelCls}>Colors</p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <div key={c.name} className="inline-flex items-center gap-2 border border-black px-3 py-2 text-xs font-medium">
                      <ColorSwatch hex={c.hex} name={c.name} size="sm" interactive={false} />
                      <span>{c.name}</span>
                      {colors.length > 1 && (
                        <button type="button" onClick={() => handleRemoveColor(c.name)} aria-label={`Remove ${c.name}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="Color name (e.g. Sand)"
                    className={cn(field, 'w-52')}
                  />
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    aria-label="Color hex"
                    className="h-11 w-11 cursor-pointer border border-black bg-white p-1"
                  />
                  <button type="button" onClick={handleAddColor} className={cn(outlineBtn, 'h-11')}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Color
                  </button>
                </div>
              </div>

              <div>
                <p className={labelCls}>Sizes (XS – XXL)</p>
                <div className="flex flex-wrap gap-2">
                  {ALL_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleSize(sz)}
                      aria-pressed={sizes.includes(sz)}
                      className={cn(
                        'h-11 w-14 border text-sm font-semibold transition-colors',
                        sizes.includes(sz)
                          ? 'border-black bg-black text-white'
                          : 'border-neutral-300 bg-white text-black hover:border-black'
                      )}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-black text-white">
                    <tr>
                      <th className="px-3 py-3 font-semibold">Color</th>
                      <th className="px-3 py-3 font-semibold">Size</th>
                      <th className="px-3 py-3 font-semibold">SKU</th>
                      <th className="px-3 py-3 font-semibold">Price</th>
                      <th className="px-3 py-3 font-semibold">Sale Price</th>
                      <th className="px-3 py-3 text-right font-semibold">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-300">
                    {variants.map((v, idx) => (
                      <tr key={`${v.color}-${v.size}`} className="hover:bg-neutral-100">
                        <td className="px-3 py-2">{v.color}</td>
                        <td className="px-3 py-2 font-semibold">{v.size}</td>
                        <td className="px-3 py-2">
                          <input
                            value={v.sku}
                            onChange={(e) => updateVariantField(idx, { sku: e.target.value })}
                            className={cn(cellField, 'w-full min-w-[130px]')}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={v.price ?? ''}
                            placeholder={`Product (${watchPrice})`}
                            aria-label={`Price for ${v.sku}; blank uses product price`}
                            onChange={(e) =>
                              updateVariantField(idx, {
                                price: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            className={cn(cellField, 'w-28 text-right tabular-nums')}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={v.salePrice ?? ''}
                            placeholder="None"
                            aria-label={`Sale price for ${v.sku}`}
                            onChange={(e) =>
                              updateVariantField(idx, {
                                salePrice: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            className={cn(cellField, 'w-28 text-right tabular-nums')}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) =>
                              updateVariantField(idx, {
                                stock: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className={cn(cellField, 'w-20 text-right tabular-nums')}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>

        {/* Right sidebar */}
        <div className="space-y-6 lg:col-span-4">
          <section className={panel}>
            <h2 className={panelHead}>Pricing</h2>
            <div className="space-y-4 p-5">
              <div>
                <label className={labelCls}>Price ({settings.currencyCode})</label>
                <input type="number" min={0} className={cn(field, 'tabular-nums')} {...register('price')} />
                {errors.price && <p className={errorCls}>{errors.price.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Sale Price (optional, overrides discount rule)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="Leave blank if none"
                  className={cn(field, 'tabular-nums')}
                  {...register('salePrice')}
                />
              </div>

              <div className="space-y-3 border-t border-neutral-200 pt-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-black">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-black"
                    {...register('discountActive')}
                  />
                  <span>Enable Sale / Discount</span>
                </label>

                {watchDiscountActive && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls}>Discount Type</label>
                      <select className={field} {...register('discountType')}>
                        <option value="">Select type</option>
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed ({settings.currencyCode})</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>
                        Discount Value {watchDiscountType === 'percentage' ? '(%)' : `(${settings.currencyCode})`}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={watchDiscountType === 'percentage' ? 100 : undefined}
                        step="any"
                        placeholder={watchDiscountType === 'percentage' ? 'e.g. 15' : 'e.g. 500'}
                        className={cn(field, 'tabular-nums')}
                        {...register('discountValue')}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs">
                  <span className="font-medium text-neutral-600">Preview Final Price</span>
                  <span className="font-mono font-semibold text-black tabular-nums">
                    {settings.currencySymbol} {previewFinalPrice.toLocaleString()}
                    {previewDiscountPct > 0 && (
                      <span className="ml-2 bg-black px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        -{previewDiscountPct}%
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className={panel}>
            <h2 className={panelHead}>Organization</h2>
            <div className="space-y-4 p-5">
              <div>
                <label className={labelCls}>Department</label>
                <select className={field} {...register('department')}>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                  <option value="unisex">Unisex</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <select className={field} {...register('categoryId')}>
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Size Guide</label>
                <select className={field} {...register('sizeGuideId')}>
                  <option value="">None</option>
                  {sizeGuides.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select className={field} {...register('status')}>
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Display Order</label>
                <input type="number" min={1} className={cn(field, 'tabular-nums')} {...register('displayOrder')} />
              </div>
              <div className="space-y-3 border-t border-black pt-4 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-black" {...register('featured')} />
                  <span>Show in Featured Collection</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-black" {...register('newArrival')} />
                  <span>Mark as New Arrival</span>
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom action bar */}
        <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t-2 border-black bg-white py-3 sm:flex-row sm:justify-end lg:col-span-12">
          <Link to="/admin/products" className={cn(outlineBtn, 'h-11 px-8 text-sm')}>
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="flex h-11 items-center justify-center border border-black bg-black px-10 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-black disabled:opacity-50"
          >
            <ButtonLoader loading={saving} loadingText="Saving Product…">
              {isEdit ? 'Save Product Changes' : 'Create Product'}
            </ButtonLoader>
          </button>
        </div>
      </form>

      <MediaPickerModal
        open={mediaTargetIdx !== null}
        onClose={() => setMediaTargetIdx(null)}
        onSelect={(url, item) => {
          if (mediaTargetIdx === 'add') {
            setImages((prev) => [
              ...prev,
              { url, alt: item?.alt ?? 'Product image', publicId: (item as any)?.publicId || '', preset: 'top' } as any,
            ]);
          } else if (typeof mediaTargetIdx === 'number') {
            setImages((prev) =>
              prev.map((m, i) =>
                i === mediaTargetIdx ? { ...m, url, alt: item?.alt ?? m.alt, publicId: (item as any)?.publicId || (m as any).publicId || '' } as any : m
              )
            );
          }
        }}
      />
    </div>
  );
}
