import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, ImagePlus, X } from 'lucide-react';

import styles from './CategoryManager.module.css';

const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '');

const emptyForm = {
  name: '',
  description: '',
  image: '',
  sortOrder: 0,
  isActive: true,
};

export default function CategoryManager() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fileInputRef = useRef(null);

  const getHeaders = () => {
    const token = localStorage.getItem('token');

    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const getUploadHeaders = () => {
    const token = localStorage.getItem('token');

    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/categories/admin`, {
        headers: getHeaders(),
        credentials: 'include',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Categories load nahi hui.');
      }

      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]:
        type === 'checkbox'
          ? checked
          : name === 'sortOrder'
            ? Number(value)
            : value,
    }));
  };

  // ---------------------------------
  // UPLOAD CATEGORY IMAGE
  // ---------------------------------

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Sirf JPG, PNG aur WebP images upload karein.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image maximum 5 MB ki honi chahiye.');
      return;
    }

    const formData = new FormData();
    formData.append('image', file);

    setUploadingImage(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(
        `${API_URL}/categories/upload-image`,
        {
          method: 'POST',
          headers: getUploadHeaders(),
          credentials: 'include',
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Image upload nahi hui.');
      }

      if (!data.image) {
        throw new Error('Cloudinary image URL receive nahi hua.');
      }

      setForm((previous) => ({
        ...previous,
        image: data.image,
      }));

      setSuccess('Category image Cloudinary par upload ho gayi.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError('');
    setSuccess('');
  };

  const handleEdit = (category) => {
    setEditingId(category._id);

    setForm({
      name: category.name || '',
      description: category.description || '',
      image: category.image || '',
      sortOrder: category.sortOrder || 0,
      isActive: category.isActive !== false,
    });

    setSuccess('');
    setError('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  // ---------------------------------
  // CREATE / UPDATE CATEGORY
  // ---------------------------------

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (uploadingImage) {
      setError('Image upload complete hone ka wait karein.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const url = editingId
        ? `${API_URL}/categories/${editingId}`
        : `${API_URL}/categories`;

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: getHeaders(),
        credentials: 'include',
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Category save nahi hui.');
      }

      setSuccess(
        editingId
          ? 'Category successfully update ho gayi.'
          : 'New category successfully create ho gayi.'
      );

      resetForm();
      await loadCategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------------------------------
  // ACTIVATE / DEACTIVATE
  // ---------------------------------

  const handleStatus = async (category) => {
    try {
      setError('');
      setSuccess('');

      const response = await fetch(
        `${API_URL}/categories/${category._id}/status`,
        {
          method: 'PATCH',
          headers: getHeaders(),
          credentials: 'include',
          body: JSON.stringify({
            isActive: !category.isActive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Status update nahi hua.');
      }

      setSuccess('Category status update ho gaya.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  };

  // ---------------------------------
  // DELETE CATEGORY
  // ---------------------------------

  const handleDelete = async (category) => {
    const confirmed = window.confirm(
      `"${category.name}" category delete karni hai?`
    );

    if (!confirmed) return;

    try {
      setError('');
      setSuccess('');

      const response = await fetch(
        `${API_URL}/categories/${category._id}`,
        {
          method: 'DELETE',
          headers: getHeaders(),
          credentials: 'include',
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Category delete nahi hui.');
      }

      setSuccess('Category delete ho gayi.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className={styles.manager}>
      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>STORE MANAGEMENT</span>
          <h1>Categories</h1>
          <p>Apne store ki product categories manage karein.</p>
        </div>

        <div className={styles.count}>
          <strong>{categories.length}</strong>
          <span>Total Categories</span>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}
      {success && <div className={styles.success}>{success}</div>}

      <div className={styles.content}>
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formHeader}>
            <h2>{editingId ? 'Edit Category' : 'Add New Category'}</h2>

            {editingId && (
              <button
                type="button"
                className={styles.cancelButton}
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>

          <label>
            Category Name *
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Example: T-Shirts"
              required
            />
          </label>

          <label>
            Description
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Category description"
              rows={3}
            />
          </label>

          {/* CATEGORY IMAGE UPLOAD */}

          <div className={styles.imageUploadSection}>
            <label>Category Image</label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              className={styles.saveButton}
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingImage}
            >
              {uploadingImage ? (
                'Uploading Image...'
              ) : (
                <>
                  <Upload size={17} />
                  Upload from Desktop
                </>
              )}
            </button>

            <small>
              PNG, JPG, WebP · Maximum 5 MB
            </small>

            <label>
              Or Add Image URL
              <input
                name="image"
                type="url"
                value={form.image}
                onChange={handleChange}
                placeholder="https://example.com/image.png"
              />
            </label>

            {form.image && (
              <div className={styles.imagePreview}>
                <img
                  src={form.image}
                  alt="Category preview"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />

                <button
                  type="button"
                  onClick={() =>
                    setForm((previous) => ({
                      ...previous,
                      image: '',
                    }))
                  }
                  aria-label="Remove category image"
                  title="Remove image"
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

          <label>
            Display Order
            <input
              type="number"
              name="sortOrder"
              min="0"
              value={form.sortOrder}
              onChange={handleChange}
            />
          </label>

          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              name="isActive"
              checked={form.isActive}
              onChange={handleChange}
            />
            Category Active
          </label>

          <button
            type="submit"
            className={styles.saveButton}
            disabled={saving || uploadingImage}
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'UPDATE CATEGORY'
                : 'CREATE CATEGORY'}
          </button>
        </form>

        {/* CATEGORY LIST */}

        <div className={styles.list}>
          <div className={styles.listHeader}>
            <h2>All Categories</h2>

            <button onClick={loadCategories} type="button">
              Refresh ↻
            </button>
          </div>

          {loading ? (
            <div className={styles.empty}>Loading categories...</div>
          ) : categories.length === 0 ? (
            <div className={styles.empty}>
              Abhi koi category nahi hai. Pehli category create karein.
            </div>
          ) : (
            <div className={styles.categoryList}>
              {categories.map((category) => (
                <article
                  className={styles.categoryCard}
                  key={category._id}
                >
                  <div className={styles.categoryImage}>
                    {category.image ? (
                      <img src={category.image} alt={category.name} />
                    ) : (
                      <span>AMW</span>
                    )}
                  </div>

                  <div className={styles.categoryDetails}>
                    <h3>{category.name}</h3>

                    <p>
                      {category.description || 'No description'}
                    </p>

                    <span
                      className={
                        category.isActive
                          ? styles.active
                          : styles.inactive
                      }
                    >
                      {category.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </div>

                  <div className={styles.actions}>
                    <button
                      type="button"
                      onClick={() => handleEdit(category)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatus(category)}
                    >
                      {category.isActive ? 'Disable' : 'Enable'}
                    </button>

                    <button
                      type="button"
                      className={styles.deleteButton}
                      onClick={() => handleDelete(category)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}