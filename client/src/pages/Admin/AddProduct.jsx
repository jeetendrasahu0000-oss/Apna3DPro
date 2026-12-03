import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Save, Package, IndianRupee, Ruler, Palette,
  ImagePlus, Upload, Settings, Search, Plus, Trash2,
  Star, Tag, CheckCircle2,
} from 'lucide-react';

import { api } from '../../api/client.js';
import styles from './AddProduct.module.css';

const UPPER_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const BOTTOM_SIZES = ['28', '30', '32', '34', '36'];

const initialForm = () => ({
  title: '',
  description: '',
  categoryId: '',
  subcategoryId: '',
  type: 'upper',
  brand: 'APNA MENS WEAR',
  fabric: '',
  price: '',
  discountPrice: '',
  stock: '0',
  lowStockThreshold: '5',
  moq: 1,
  sizes: [],
  bottomSizes: [],
  colors: [],
  images: [],
  isFeatured: false,
  isBestSeller: false,
  isNewArrival: false,
  status: 'draft',
  seo: {
    slug: '',
    metaTitle: '',
    metaDescription: '',
  },
});

const slugify = (value = '') =>
  value.toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const extractList = (data, key) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data?.[key])) return data.data[key];
  return [];
};

export default function AddProduct() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);

  const [colorInput, setColorInput] = useState({
    name: '',
    hex: '#111111',
    stock: '0',
  });

  const [imageInput, setImageInput] = useState({
    url: '',
    alt: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateSeo = (field, value) => {
    setForm((previous) => ({
      ...previous,
      seo: {
        ...previous.seo,
        [field]: value,
      },
    }));
  };

  // Collection checkboxes ke liye dedicated handler
  const updateCollection = (field, checked) => {
    setForm((previous) => ({
      ...previous,
      [field]: Boolean(checked),
    }));
  };

  const loadCategories = useCallback(async () => {
    const data = await api('/categories');
    setCategories(extractList(data, 'categories'));
  }, []);

  const loadSubcategories = useCallback(async (categoryId) => {
    if (!categoryId) {
      setSubcategories([]);
      return;
    }

    try {
      const data = await api(
        `/subcategories?category=${encodeURIComponent(categoryId)}`
      );
      setSubcategories(extractList(data, 'subcategories'));
    } catch {
      setSubcategories([]);
    }
  }, []);

  const loadProduct = useCallback(async () => {
    if (!id) {
      setForm(initialForm());
      return;
    }

   const data = await api(`/products/admin/${id}`);
    const product = data.product || data.data?.product || data;

    const images = Array.isArray(product.images)
      ? product.images.map((image, index) => ({
          url: typeof image === 'string' ? image : image.url || '',
          publicId: typeof image === 'string' ? '' : image.publicId || '',
          alt: typeof image === 'string' ? '' : image.alt || '',
          isPrimary: typeof image === 'string'
            ? index === 0
            : Boolean(image.isPrimary),
        }))
      : [];

    const colors = Array.isArray(product.colors)
      ? product.colors.map((color) => ({
          name: color.name || '',
          hex: color.hex || '#000000',
          stock: String(color.stock ?? 0),
        }))
      : [];

    setForm({
      ...initialForm(),
      title: product.title || product.name || '',
      description: product.description || '',
      categoryId:
        product.categoryId?._id ||
        product.categoryId ||
        product.category?._id ||
        '',
      subcategoryId:
        product.subcategoryId?._id ||
        product.subcategoryId ||
        product.subcategory?._id ||
        '',
      type: product.type || 'upper',
      brand: product.brand || '',
      fabric: product.fabric || '',
      price: String(product.pricePerPiece ?? product.price ?? ''),
      discountPrice: String(product.discountPrice ?? ''),
      stock: String(product.stock ?? 0),
      lowStockThreshold: String(product.lowStockThreshold ?? 5),
      moq: 1,
      sizes: product.sizes || [],
      bottomSizes: product.bottomSizes || [],
      colors,
      images,
      isFeatured: Boolean(product.isFeatured),
      isBestSeller: Boolean(product.isBestSeller),
      isNewArrival: Boolean(product.isNewArrival),
      status: product.status || 'draft',
      seo: {
        slug: product.seo?.slug || product.slug || '',
        metaTitle: product.seo?.metaTitle || product.metaTitle || '',
        metaDescription:
          product.seo?.metaDescription || product.metaDescription || '',
      },
    });
  }, [id]);

  useEffect(() => {
    let active = true;

    const initialize = async () => {
      setLoading(true);
      setError('');

      try {
        await loadCategories();

        if (id) {
          await loadProduct();
        } else {
          setForm(initialForm());
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Product load nahi ho saka.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    initialize();

    return () => {
      active = false;
    };
  }, [id, loadCategories, loadProduct]);

  useEffect(() => {
    loadSubcategories(form.categoryId);
  }, [form.categoryId, loadSubcategories]);

  const toggleSize = (field, size) => {
    setForm((previous) => {
      const current = previous[field] || [];

      return {
        ...previous,
        [field]: current.includes(size)
          ? current.filter((item) => item !== size)
          : [...current, size],
      };
    });
  };

  const addColor = () => {
    const name = colorInput.name.trim();

    if (!name) {
      setError('Color name enter karein.');
      return;
    }

    if (
      form.colors.some(
        (color) => color.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      setError('Ye color pehle se add hai.');
      return;
    }

    setError('');

    updateField('colors', [
      ...form.colors,
      {
        name,
        hex: colorInput.hex,
        stock: String(Math.max(0, Number(colorInput.stock) || 0)),
      },
    ]);

    setColorInput({
      name: '',
      hex: '#111111',
      stock: '0',
    });
  };

  const removeColor = (index) => {
    updateField(
      'colors',
      form.colors.filter((_, itemIndex) => itemIndex !== index)
    );
  };

  const addImage = () => {
    const url = imageInput.url.trim();

    if (!url) {
      setError('Image URL enter karein.');
      return;
    }

    try {
      new URL(url);
    } catch {
      setError('Valid image URL enter karein.');
      return;
    }

    if (form.images.length >= 10) {
      setError('Maximum 10 product images allowed hain.');
      return;
    }

    setError('');

    updateField('images', [
      ...form.images.map((image) => ({
        ...image,
        isPrimary: false,
      })),
      {
        url,
        publicId: '',
        alt: imageInput.alt.trim(),
        isPrimary: form.images.length === 0,
      },
    ]);

    setImageInput({ url: '', alt: '' });
  };

  const uploadDesktopImages = async (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    event.target.value = '';

    if (!selectedFiles.length) return;

    const remainingSlots = 10 - form.images.length;

    if (selectedFiles.length > remainingSlots) {
      setError(`Aap maximum ${remainingSlots} aur images upload kar sakte hain.`);
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (selectedFiles.some((file) => !allowedTypes.includes(file.type))) {
      setError('Sirf JPG, PNG aur WebP images upload kar sakte hain.');
      return;
    }

    if (selectedFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Har image ka size 5 MB se kam hona chahiye.');
      return;
    }

    const formData = new FormData();
    selectedFiles.forEach((file) => formData.append('images', file));

    setError('');
    setSuccess('');
    setUploadingImages(true);

    try {
      const response = await api('/products/upload-images', {
        method: 'POST',
        body: formData,
      });

      const uploadedImages = Array.isArray(response.images)
        ? response.images
        : [];

      if (!uploadedImages.length) {
        throw new Error('Cloudinary se image URLs receive nahi hue.');
      }

      setForm((previous) => {
        const newImages = uploadedImages.map((image, index) => ({
          url: image.url,
          publicId: image.publicId || '',
          alt: image.alt || selectedFiles[index]?.name || 'Product image',
          isPrimary: false,
        }));

        const combined = [...previous.images, ...newImages];

        if (combined.length && !combined.some((image) => image.isPrimary)) {
          combined[0] = { ...combined[0], isPrimary: true };
        }

        return { ...previous, images: combined };
      });

      setSuccess(`${uploadedImages.length} image(s) Cloudinary par upload ho gayi.`);
    } catch (err) {
      setError(err.message || 'Images upload nahi ho sakin.');
    } finally {
      setUploadingImages(false);
    }
  };

  const setPrimaryImage = (index) => {
    updateField(
      'images',
      form.images.map((image, imageIndex) => ({
        ...image,
        isPrimary: imageIndex === index,
      }))
    );
  };

  const removeImage = (index) => {
    const remaining = form.images.filter((_, imageIndex) => imageIndex !== index);

    if (remaining.length && !remaining.some((image) => image.isPrimary)) {
      remaining[0] = { ...remaining[0], isPrimary: true };
    }

    updateField('images', remaining);
  };

  const validateForm = () => {
    if (!form.title.trim()) return 'Product title required hai.';
    if (!form.categoryId) return 'Category select karein.';
    if (!form.price || Number(form.price) <= 0) return 'Valid product price enter karein.';
    if (Number(form.discountPrice || 0) < 0) return 'Discount price valid nahi hai.';
    if (Number(form.discountPrice || 0) > Number(form.price)) {
      return 'Discount price original price se zyada nahi ho sakti.';
    }
    if (Number(form.stock) < 0) return 'Stock negative nahi ho sakta.';
    if (!form.images.length) return 'Kam se kam ek product image add karein.';
    if (form.type === 'upper' && !form.sizes.length) {
      return 'Upper product ke liye size select karein.';
    }
    if (form.type === 'bottom' && !form.bottomSizes.length) {
      return 'Bottom product ke liye size select karein.';
    }
    if (
      form.type === 'cord-set' &&
      (!form.sizes.length || !form.bottomSizes.length)
    ) {
      return 'Cord Set ke upper aur bottom dono sizes select karein.';
    }

    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (uploadingImages) {
      setError('Images upload complete hone ka wait karein.');
      return;
    }

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);

    try {
      const primaryImage = form.images.find((image) => image.isPrimary);

      const payload = {
        title: form.title.trim(),
        name: form.title.trim(),
        description: form.description.trim(),
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || undefined,
        type: form.type,
        brand: form.brand.trim(),
        fabric: form.fabric.trim(),
        price: Number(form.price),
        pricePerPiece: Number(form.price),
        discountPrice: Number(form.discountPrice || 0),
        stock: Number(form.stock || 0),
        lowStockThreshold: Number(form.lowStockThreshold || 5),
        moq: 1,
        minOrderQuantity: 1,
        sizes: form.type === 'bottom' ? [] : form.sizes,
        bottomSizes: form.type === 'upper' ? [] : form.bottomSizes,
        colors: form.colors.map((color) => ({
          name: color.name,
          hex: color.hex,
          stock: Number(color.stock || 0),
        })),
        images: form.images.map((image, index) => ({
          url: image.url,
          publicId: image.publicId || '',
          alt: image.alt,
          isPrimary: Boolean(image.isPrimary),
          sortOrder: index,
        })),
        primaryImage: primaryImage?.url || '',
        isFeatured: Boolean(form.isFeatured),
        isBestSeller: Boolean(form.isBestSeller),
        isNewArrival: Boolean(form.isNewArrival),
        status: form.status,
        isActive: form.status === 'published',
        seo: {
          slug: form.seo.slug.trim() || slugify(form.title),
          metaTitle: form.seo.metaTitle.trim(),
          metaDescription: form.seo.metaDescription.trim(),
        },
      };

      if (isEditing) {
        await api(`/products/${id}`, {
          method: 'PUT',
          body: payload,
        });
      } else {
        await api('/products', {
          method: 'POST',
          body: payload,
        });
      }

      navigate('/admin/products', {
        replace: true,
        state: {
          message: isEditing ? 'Product update ho gaya.' : 'New product add ho gaya.',
        },
      });
    } catch (err) {
      setError(err.message || 'Product save nahi ho saka.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <span className={styles.spinner} />
        Loading...
      </div>
    );
  }

  const collectionOptions = [
    {
      key: 'isFeatured',
      title: 'Featured Product',
      description: 'Homepage featured section',
    },
    {
      key: 'isBestSeller',
      title: 'Best Seller',
      description: 'Best seller collection',
    },
    {
      key: 'isNewArrival',
      title: 'New Arrival',
      description: 'New arrival collection',
    },
  ];

  return (
    <main className={styles.formPage}>
      <div className={styles.topBar}>
        <div className={styles.titleArea}>
          <Link to="/admin/products" className={styles.backButton}>
            <ArrowLeft size={17} />
          </Link>
          <div>
            <h1>{isEditing ? 'Edit Product' : 'Add Product'}</h1>
            <span>{isEditing ? 'Update listing' : 'New listing'}</span>
          </div>
        </div>

        <span className={styles.formStatus}>
          {form.status === 'published' ? 'Published' : 'Draft'}
        </span>
      </div>

      {error && <div className={styles.error} role="alert">{error}</div>}
      {success && <div className={styles.success} role="status">{success}</div>}

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.formMain}>
          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionIcon}><Package size={19} /></span>
              <div>
                <h2>Basic Information</h2>
                <span>Product details</span>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="title">Product Name *</label>
              <input
                id="title"
                value={form.title}
                onChange={(event) => {
                  const title = event.target.value;
                  updateField('title', title);

                  if (!form.seo.slug || form.seo.slug === slugify(form.title)) {
                    updateSeo('slug', slugify(title));
                  }
                }}
                placeholder="Enter product name"
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                rows="4"
                value={form.description}
                onChange={(event) => updateField('description', event.target.value)}
                placeholder="Product description..."
              />
            </div>

            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="category">Category *</label>
                <select
                  id="category"
                  value={form.categoryId}
                  onChange={(event) => {
                    setForm((previous) => ({
                      ...previous,
                      categoryId: event.target.value,
                      subcategoryId: '',
                    }));
                  }}
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="subcategory">Subcategory</label>
                <select
                  id="subcategory"
                  value={form.subcategoryId}
                  onChange={(event) => updateField('subcategoryId', event.target.value)}
                  disabled={!form.categoryId}
                >
                  <option value="">Select Subcategory</option>
                  {subcategories.map((subcategory) => (
                    <option key={subcategory._id} value={subcategory._id}>
                      {subcategory.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="type">Product Type *</label>
                <select
                  id="type"
                  value={form.type}
                  onChange={(event) => {
                    const type = event.target.value;
                    setForm((previous) => ({
                      ...previous,
                      type,
                      sizes: type === 'bottom' ? [] : previous.sizes,
                      bottomSizes: type === 'upper' ? [] : previous.bottomSizes,
                    }));
                  }}
                >
                  <option value="upper">Upper Wear</option>
                  <option value="bottom">Bottom Wear</option>
                  <option value="cord-set">Cord Set</option>
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="brand">Brand</label>
                <input
                  id="brand"
                  value={form.brand}
                  onChange={(event) => updateField('brand', event.target.value)}
                  placeholder="Brand name"
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="fabric">Fabric</label>
                <input
                  id="fabric"
                  value={form.fabric}
                  onChange={(event) => updateField('fabric', event.target.value)}
                  placeholder="Cotton, Linen..."
                />
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={`${styles.sectionIcon} ${styles.greenIcon}`}>
                <IndianRupee size={19} />
              </span>
              <div>
                <h2>Price & Inventory</h2>
                <span>Pricing and stock</span>
              </div>
            </div>

            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="price">Price Per Piece (₹) *</label>
                <input
                  id="price"
                  type="number"
                  min="1"
                  value={form.price}
                  onChange={(event) => updateField('price', event.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="discountPrice">Discount Price (₹)</label>
                <input
                  id="discountPrice"
                  type="number"
                  min="0"
                  value={form.discountPrice}
                  onChange={(event) => updateField('discountPrice', event.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="stock">Total Stock *</label>
                <input
                  id="stock"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(event) => updateField('stock', event.target.value)}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="lowStockThreshold">Low Stock Alert</label>
                <input
                  id="lowStockThreshold"
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(event) => updateField('lowStockThreshold', event.target.value)}
                />
              </div>
            </div>

            <div className={styles.retailNote}>
              <CheckCircle2 size={18} />
              <span>Retail selling · Minimum order: <strong>1 Piece</strong></span>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={`${styles.sectionIcon} ${styles.orangeIcon}`}>
                <Ruler size={19} />
              </span>
              <div>
                <h2>Product Sizes</h2>
                <span>Available size options</span>
              </div>
            </div>

            {form.type !== 'bottom' && (
              <div className={styles.sizeGroup}>
                <h3>{form.type === 'cord-set' ? 'Upper Sizes' : 'Select Sizes'}</h3>
                <div className={styles.sizeOptions}>
                  {UPPER_SIZES.map((size) => (
                    <button
                      type="button"
                      key={size}
                      className={form.sizes.includes(size) ? styles.sizeActive : styles.sizeButton}
                      onClick={() => toggleSize('sizes', size)}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {form.type !== 'upper' && (
              <div className={styles.sizeGroup}>
                <h3>{form.type === 'cord-set' ? 'Bottom Sizes' : 'Select Sizes'}</h3>
                <div className={styles.sizeOptions}>
                  {BOTTOM_SIZES.map((size) => (
                    <button
                      type="button"
                      key={size}
                      className={form.bottomSizes.includes(size) ? styles.sizeActive : styles.sizeButton}
                      onClick={() => toggleSize('bottomSizes', size)}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {form.type === 'cord-set' && (
              <div className={styles.infoNote}>
                Cord Set: customer upper aur bottom size alag select karega.
              </div>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={`${styles.sectionIcon} ${styles.pinkIcon}`}>
                <Palette size={19} />
              </span>
              <div>
                <h2>Product Colors</h2>
                <span>Color and stock options</span>
              </div>
            </div>

            <div className={styles.colorInputGrid}>
              <div className={styles.field}>
                <label htmlFor="colorName">Color Name</label>
                <input
                  id="colorName"
                  value={colorInput.name}
                  onChange={(event) => setColorInput((previous) => ({
                    ...previous,
                    name: event.target.value,
                  }))}
                  placeholder="Black"
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="colorHex">Color</label>
                <input
                  id="colorHex"
                  className={styles.colorPicker}
                  type="color"
                  value={colorInput.hex}
                  onChange={(event) => setColorInput((previous) => ({
                    ...previous,
                    hex: event.target.value,
                  }))}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="colorStock">Stock</label>
                <input
                  id="colorStock"
                  type="number"
                  min="0"
                  value={colorInput.stock}
                  onChange={(event) => setColorInput((previous) => ({
                    ...previous,
                    stock: event.target.value,
                  }))}
                />
              </div>

              <button type="button" className={styles.smallAddButton} onClick={addColor}>
                <Plus size={16} /> Add Color
              </button>
            </div>

            {form.colors.length > 0 && (
              <div className={styles.colorList}>
                {form.colors.map((color, index) => (
                  <div className={styles.colorItem} key={`${color.name}-${index}`}>
                    <span className={styles.colorSwatch} style={{ backgroundColor: color.hex }} />
                    <strong>{color.name}</strong>
                    <span>Stock: {color.stock}</span>
                    <button
                      type="button"
                      onClick={() => removeColor(index)}
                      aria-label={`Remove ${color.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={`${styles.sectionIcon} ${styles.purpleIcon}`}>
                <ImagePlus size={19} />
              </span>
              <div>
                <h2>Product Images</h2>
                <span>Cloudinary upload or image URL</span>
              </div>
            </div>

            <div className={styles.imageInputGrid}>
              <div className={styles.field}>
                <label htmlFor="desktopImages">Upload from Desktop</label>
                <input
                  ref={fileInputRef}
                  id="desktopImages"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={uploadDesktopImages}
                  disabled={uploadingImages || form.images.length >= 10}
                />
                <small>JPG, PNG, WebP · Maximum 10 images · 5 MB per image</small>
              </div>

              <button
                type="button"
                className={styles.smallAddButton}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingImages || form.images.length >= 10}
              >
                <Upload size={16} />
                {uploadingImages ? 'Uploading...' : 'Upload to Cloudinary'}
              </button>
            </div>

            {uploadingImages && (
              <div className={styles.infoNote}>
                Images Cloudinary par upload ho rahi hain. Please wait...
              </div>
            )}

            <div className={styles.infoNote}>{form.images.length}/10 images added</div>

            <div className={styles.imageInputGrid}>
              <div className={styles.field}>
                <label htmlFor="imageUrl">Or Add Image URL</label>
                <input
                  id="imageUrl"
                  type="url"
                  value={imageInput.url}
                  onChange={(event) => setImageInput((previous) => ({
                    ...previous,
                    url: event.target.value,
                  }))}
                  placeholder="https://example.com/image.jpg"
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="imageAlt">Image Name</label>
                <input
                  id="imageAlt"
                  value={imageInput.alt}
                  onChange={(event) => setImageInput((previous) => ({
                    ...previous,
                    alt: event.target.value,
                  }))}
                  placeholder="Front view"
                />
              </div>

              <button
                type="button"
                className={styles.smallAddButton}
                onClick={addImage}
                disabled={form.images.length >= 10}
              >
                <Plus size={16} /> Add Image
              </button>
            </div>

            {form.images.length > 0 && (
              <div className={styles.imageGrid}>
                {form.images.map((image, index) => (
                  <div className={styles.imageCard} key={`${image.url}-${index}`}>
                    <div className={styles.imagePreview}>
                      <img src={image.url} alt={image.alt || `Product ${index + 1}`} />
                      {image.isPrimary && (
                        <span className={styles.primaryBadge}>
                          <Star size={12} fill="currentColor" /> Primary
                        </span>
                      )}
                    </div>

                    <div className={styles.imageActions}>
                      <button
                        type="button"
                        className={image.isPrimary ? styles.primaryActive : styles.primaryButton}
                        onClick={() => setPrimaryImage(index)}
                      >
                        {image.isPrimary ? 'Primary ✓' : 'Set Primary'}
                      </button>
                      <button
                        type="button"
                        className={styles.removeImage}
                        onClick={() => removeImage(index)}
                        aria-label="Remove image"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* FIXED COLLECTION CHECKBOXES */}
          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={`${styles.sectionIcon} ${styles.orangeIcon}`}>
                <Settings size={19} />
              </span>
              <div>
                <h2>Product Settings</h2>
                <span>Visibility and collections</span>
              </div>
            </div>

            <div className={styles.settingsGrid}>
              {collectionOptions.map((option) => (
                <div
                  key={option.key}
                  className={`${styles.checkboxCard} ${
                    form[option.key] ? styles.checkboxCardActive : ''
                  }`}
                >
                  <input
                    id={option.key}
                    className={styles.collectionCheckbox}
                    type="checkbox"
                    checked={Boolean(form[option.key])}
                    onChange={(event) =>
                      updateCollection(option.key, event.target.checked)
                    }
                  />

                  <label htmlFor={option.key} className={styles.checkboxLabel}>
                    <span className={styles.checkboxVisual} aria-hidden="true" />
                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.description}</small>
                    </span>
                  </label>
                </div>
              ))}
            </div>

            <div className={styles.field}>
              <label htmlFor="status">Product Status</label>
              <select
                id="status"
                value={form.status}
                onChange={(event) => updateField('status', event.target.value)}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <span className={`${styles.sectionIcon} ${styles.blueIcon}`}>
                <Search size={19} />
              </span>
              <div>
                <h2>SEO Settings</h2>
                <span>Search engine details</span>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="slug">Product URL</label>
              <input
                id="slug"
                value={form.seo.slug}
                onChange={(event) => updateSeo('slug', slugify(event.target.value))}
                placeholder="product-url"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="metaTitle">Meta Title</label>
              <input
                id="metaTitle"
                value={form.seo.metaTitle}
                onChange={(event) => updateSeo('metaTitle', event.target.value)}
                placeholder="SEO title"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="metaDescription">Meta Description</label>
              <textarea
                id="metaDescription"
                rows="3"
                value={form.seo.metaDescription}
                onChange={(event) => updateSeo('metaDescription', event.target.value)}
                placeholder="SEO description..."
              />
            </div>
          </section>
        </div>

        <aside className={styles.formSide}>
          <div className={styles.sideCard}>
            <h3>Product Preview</h3>
            <div className={styles.previewImage}>
              {form.images.length > 0 ? (
                <img
                  src={form.images.find((image) => image.isPrimary)?.url || form.images[0].url}
                  alt="Product preview"
                />
              ) : (
                <Package size={42} />
              )}
            </div>

            <strong className={styles.previewName}>
              {form.title || 'Product Name'}
            </strong>
            <span className={styles.previewPrice}>
              ₹{Number(form.discountPrice || form.price || 0).toLocaleString('en-IN')}
            </span>
            <span className={styles.previewStatus}>
              {form.status === 'published' ? 'Published' : 'Draft'}
            </span>
          </div>

          <div className={styles.sideCard}>
            <h3>Product Details</h3>
            <div className={styles.summaryRow}>
              <span>Category</span>
              <strong>
                {categories.find((item) => item._id === form.categoryId)?.name || '—'}
              </strong>
            </div>
            <div className={styles.summaryRow}>
              <span>Product Type</span>
              <strong>{form.type}</strong>
            </div>
            <div className={styles.summaryRow}>
              <span>Stock</span>
              <strong>{form.stock || 0}</strong>
            </div>
            <div className={styles.summaryRow}>
              <span>Colors</span>
              <strong>{form.colors.length}</strong>
            </div>
            <div className={styles.summaryRow}>
              <span>Images</span>
              <strong>{form.images.length}</strong>
            </div>
          </div>

          <div className={styles.sideCard}>
            <h3>Collections</h3>
            <div className={styles.collectionRow}>
              <Tag size={15} /> Featured: {form.isFeatured ? 'Yes' : 'No'}
            </div>
            <div className={styles.collectionRow}>
              <Star size={15} /> Best Seller: {form.isBestSeller ? 'Yes' : 'No'}
            </div>
            <div className={styles.collectionRow}>
              <Star size={15} /> New Arrival: {form.isNewArrival ? 'Yes' : 'No'}
            </div>
          </div>
        </aside>

        <div className={styles.submitArea}>
          <Link to="/admin/products" className={styles.cancelButton}>
            Cancel
          </Link>
          <button
            type="submit"
            className={styles.submitButton}
            disabled={saving || uploadingImages}
          >
            <Save size={17} />
            {saving ? 'Saving...' : isEditing ? 'Update Product' : 'Save Product'}
          </button>
        </div>
      </form>
    </main>
  );
}