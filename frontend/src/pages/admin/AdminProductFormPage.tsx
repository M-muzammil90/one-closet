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

const productSchema = z.object({
  title: z.string().trim().min(2, 'Product title is required.'),
  slug: z.string().trim().optional(),
  description: z.string().trim().min(10, 'Add a clear product description.'),
  categoryId: z.string().min(1, 'Select a category.'),
  department: z.enum(['men', 'women', 'unisex']),
  price: z.coerce.number().min(100, 'Enter a valid price.'),
  salePrice: z.union([z.coerce.number().min(0), z.literal('')]).optional(),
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
    return <div className="p-10 text-center text-sm text-[#666663]">Loading product…</div>;
  }

  if (isEdit && !existingProduct) {
    if (isEdit && loadingProduct && !existingProduct) {
    return <PageLoader variant="panel" delayMs={80} label="Loading Product Record" />;
  }

  return (
      <div className="border border-[#E8E8E5] p-10 text-center">
        <p className="text-sm text-[#666663]">Product not found.</p>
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

    const parsedSale =
      values.salePrice === '' || values.salePrice === undefined || Number(values.salePrice) <= 0
        ? undefined
        : Number(values.salePrice);

    const payload = {
      title: values.title,
      slug: values.slug ? slugify(values.slug) : slugify(values.title),
      description: values.description,
      categoryId: values.categoryId,
      department: values.department,
      price: Number(values.price),
      salePrice: parsedSale && parsedSale < Number(values.price) ? parsedSale : undefined,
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/admin/products" className="text-xs text-[#666663] hover:text-[#171717]">
            &larr; Back to Products
          </Link>
          <h1 className="mt-1 font-display text-2xl font-medium text-[#171717]">
            {isEdit ? `Edit: ${existingProduct?.title}` : 'Add Product'}
          </h1>
        </div>
        {isEdit && existingProduct && (
          <Link
            to={`/product/${existingProduct.slug}`}
            className="text-xs font-medium text-[#343B2E] underline underline-offset-4"
          >
            Preview on Storefront
          </Link>
        )}
      </div>

      {formError && (
        <div className="border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs text-[#8B2E2E]">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left main column */}
        <div className="space-y-6 lg:col-span-8">
          <section className="border border-[#E8E8E5] p-5 space-y-4">
            <h2 className="font-display text-sm font-medium text-[#171717]">Basic Information</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium">Product Title</label>
                <input className="mz-input" {...register('title')} />
                {errors.title && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.title.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">URL Slug (optional)</label>
                <input className="mz-input font-mono text-xs" placeholder="auto-generated" {...register('slug')} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">SKU Prefix</label>
                <input className="mz-input font-mono text-xs uppercase" {...register('skuPrefix')} />
                {errors.skuPrefix && (
                  <p className="mt-1 text-xs text-[#8B2E2E]">{errors.skuPrefix.message}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium">Description</label>
                <textarea rows={3} className="mz-input resize-y" {...register('description')} />
                {errors.description && (
                  <p className="mt-1 text-xs text-[#8B2E2E]">{errors.description.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">Fabric</label>
                <input className="mz-input" {...register('fabric')} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">Fit</label>
                <input className="mz-input" {...register('fit')} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">Details (one per line)</label>
                <textarea rows={3} className="mz-input resize-y text-xs" {...register('detailsText')} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">Care Instructions (one per line)</label>
                <textarea rows={3} className="mz-input resize-y text-xs" {...register('careText')} />
              </div>
            </div>
          </section>

          {/* Media gallery */}
          <section className="border border-[#E8E8E5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-medium text-[#171717]">Product Gallery</h2>
              <div className="flex items-center gap-2">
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
                  className="inline-flex h-8 items-center gap-1.5 bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
                >
                  <ButtonLoader loading={uploadingImg} loadingText="Uploading…">
                    <span className="inline-flex items-center gap-1.5">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload to Cloudinary</span>
                    </span>
                  </ButtonLoader>
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTargetIdx('add')}
                  className="inline-flex h-8 items-center gap-1.5 border border-[#E8E8E5] px-3 text-xs font-medium text-[#171717] hover:border-[#171717]"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Media Library
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((img, idx) => (
                <div key={`${img.url}-${idx}`} className="border border-[#E8E8E5] p-2 space-y-2">
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F2]">
                    <BrandImage src={img.url} alt={img.alt} preset={img.preset ?? 'center'} />
                    {idx === 0 && (
                      <span className="absolute top-1.5 left-1.5 bg-[#171717] px-1.5 py-0.5 text-[10px] text-white">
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
                    className="w-full border border-[#E8E8E5] px-2 py-1 text-[11px]"
                    aria-label="Image crop framing"
                  >
                    {FOCAL_PRESET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setMediaTargetIdx(idx)}
                      className="text-[#343B2E] underline underline-offset-2"
                    >
                      Replace
                    </button>
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#8B2E2E]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Colors, Sizes & Variant Stock */}
          <section className="border border-[#E8E8E5] p-5 space-y-5">
            <h2 className="font-display text-sm font-medium text-[#171717]">
              Colors, Sizes &amp; Variant Inventory
            </h2>

            <div>
              <p className="text-xs font-medium text-[#171717]">Colors</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {colors.map((c) => (
                  <div
                    key={c.name}
                    className="inline-flex items-center gap-2 border border-[#E8E8E5] bg-[#F5F5F2]/60 px-2.5 py-1.5 text-xs"
                  >
                    <ColorSwatch hex={c.hex} name={c.name} size="sm" interactive={false} />
                    <span>{c.name}</span>
                    {colors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveColor(c.name)}
                        aria-label={`Remove ${c.name}`}
                        className="text-[#777777] hover:text-[#8B2E2E]"
                      >
                        <Trash2 className="h-3 w-3" />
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
                  className="mz-input w-44"
                />
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  aria-label="Color hex"
                  className="h-10 w-10 cursor-pointer border border-[#E8E8E5] bg-white p-1"
                />
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="inline-flex h-10 items-center gap-1 border border-[#171717] px-3 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Color
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#171717]">Sizes (XS – XXL)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {ALL_SIZES.map((sz) => {
                  const active = sizes.includes(sz);
                  if (isEdit && loadingProduct && !existingProduct) {
    return <PageLoader variant="panel" delayMs={80} label="Loading Product Record" />;
  }

  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleSize(sz)}
                      className={cn(
                        'h-9 w-12 border text-xs font-medium transition-colors',
                        active
                          ? 'border-[#171717] bg-[#171717] text-white'
                          : 'border-[#E8E8E5] text-[#171717] hover:border-[#171717]'
                      )}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E8E8E5]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8E8E5] bg-[#F5F5F2] text-[#444441]">
                    <th className="px-3 py-2 font-medium">Color</th>
                    <th className="px-3 py-2 font-medium">Size</th>
                    <th className="px-3 py-2 font-medium">SKU</th>
                    <th className="px-3 py-2 font-medium text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E5]">
                  {variants.map((v, idx) => (
                    <tr key={`${v.color}-${v.size}`}>
                      <td className="px-3 py-2 text-[#171717]">{v.color}</td>
                      <td className="px-3 py-2 font-medium text-[#171717]">{v.size}</td>
                      <td className="px-3 py-2">
                        <input
                          value={v.sku}
                          onChange={(e) => updateVariantField(idx, { sku: e.target.value })}
                          className="w-full min-w-[130px] border border-[#E8E8E5] px-2 py-1 font-mono text-[11px]"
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
                          className="w-20 border border-[#E8E8E5] px-2 py-1 text-right font-mono text-[11px] tabular-nums"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right sidebar */}
        <div className="space-y-6 lg:col-span-4">
          <section className="border border-[#E8E8E5] p-5 space-y-4">
            <h2 className="font-display text-sm font-medium text-[#171717]">Pricing</h2>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                Price ({settings.currencyCode})
              </label>
              <input type="number" min={0} className="mz-input tabular-nums" {...register('price')} />
              {errors.price && <p className="mt-1 text-xs text-[#8B2E2E]">{errors.price.message}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">
                Sale Price (optional, must be lower)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Leave blank if none"
                className="mz-input tabular-nums"
                {...register('salePrice')}
              />
            </div>
          </section>

          <section className="border border-[#E8E8E5] p-5 space-y-4">
            <h2 className="font-display text-sm font-medium text-[#171717]">Organization</h2>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Department</label>
              <select className="mz-input" {...register('department')}>
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="unisex">Unisex</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Category</label>
              <select className="mz-input" {...register('categoryId')}>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Size Guide</label>
              <select className="mz-input" {...register('sizeGuideId')}>
                <option value="">None</option>
                {sizeGuides.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Status</label>
              <select className="mz-input" {...register('status')}>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Display Order</label>
              <input type="number" min={1} className="mz-input tabular-nums" {...register('displayOrder')} />
            </div>
            <div className="space-y-2 border-t border-[#E8E8E5] pt-3 text-xs">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" className="accent-[#171717]" {...register('featured')} />
                <span>Show in Featured Collection</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" className="accent-[#171717]" {...register('newArrival')} />
                <span>Mark as New Arrival</span>
              </label>
            </div>
          </section>

          <div className="flex flex-col gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex h-11 w-full items-center justify-center bg-[#171717] text-xs font-medium text-white transition-colors hover:bg-[#343B2E] disabled:opacity-60"
            >
              <ButtonLoader loading={saving} loadingText="Saving Product…">
                {isEdit ? 'Save Product Changes' : 'Create Product'}
              </ButtonLoader>
            </button>
            <Link
              to="/admin/products"
              className="flex h-10 w-full items-center justify-center border border-[#E8E8E5] text-xs font-medium text-[#171717] hover:border-[#171717]"
            >
              Cancel
            </Link>
          </div>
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
