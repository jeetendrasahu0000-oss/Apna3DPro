import { useCallback, useEffect, useState } from 'react';
import styles from './SubcategoryManager.module.css';

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/$/, '');

const emptyForm = {
  name: '',
  category: '',
  description: '',
  image: '',
  sortOrder: 0,
  isActive: true,
  showOnHomepage: false,
};

export default function SubcategoryManager() {
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [filterCategory, setFilterCategory] = useState('all');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const getHeaders = () => {
    const token = localStorage.getItem('token');

    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadCategories = useCallback(async () => {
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
    }
  }, []);

  const loadSubcategories = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const query =
        filterCategory !== 'all'
          ? `?category=${encodeURIComponent(filterCategory)}`
          : '';

      const response = await fetch(
        `${API_URL}/subcategories/admin${query}`,
        {
          headers: getHeaders(),
          credentials: 'include',
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Subcategories load nahi hui.'
        );
      }

      setSubcategories(data.subcategories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterCategory]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadSubcategories();
  }, [loadSubcategories]);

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

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleEdit = (subcategory) => {
    setEditingId(subcategory._id);

    setForm({
      name: subcategory.name || '',
      category:
        subcategory.category?._id ||
        subcategory.category ||
        '',
      description: subcategory.description || '',
      image: subcategory.image || '',
      sortOrder: subcategory.sortOrder || 0,
      isActive: subcategory.isActive !== false,
      showOnHomepage: subcategory.showOnHomepage === true,
    });

    setError('');
    setSuccess('');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const url = editingId
        ? `${API_URL}/subcategories/${editingId}`
        : `${API_URL}/subcategories`;

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: getHeaders(),
        credentials: 'include',
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Subcategory save nahi hui.'
        );
      }

      setSuccess(
        editingId
          ? 'Subcategory successfully update ho gayi.'
          : 'New subcategory successfully create ho gayi.'
      );

      resetForm();
      await loadSubcategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (subcategory) => {
    try {
      setError('');
      setSuccess('');

      const response = await fetch(
        `${API_URL}/subcategories/${subcategory._id}/status`,
        {
          method: 'PATCH',
          headers: getHeaders(),
          credentials: 'include',
          body: JSON.stringify({
            isActive: !subcategory.isActive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Status update nahi hua.'
        );
      }

      setSuccess('Subcategory status update ho gaya.');
      await loadSubcategories();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (subcategory) => {
    const confirmed = window.confirm(
      `"${subcategory.name}" subcategory delete karni hai?`
    );

    if (!confirmed) return;

    try {
      setError('');
      setSuccess('');

      const response = await fetch(
        `${API_URL}/subcategories/${subcategory._id}`,
        {
          method: 'DELETE',
          headers: getHeaders(),
          credentials: 'include',
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || 'Subcategory delete nahi hui.'
        );
      }

      setSuccess('Subcategory delete ho gayi.');
      await loadSubcategories();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className={styles.manager}>
      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>STORE MANAGEMENT</span>
          <h1>Subcategories</h1>
          <p>Categories ke andar product groups manage karein.</p>
        </div>

        <div className={styles.count}>
          <strong>{subcategories.length}</strong>
          <span>Total Subcategories</span>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}
      {success && <div className={styles.success}>{success}</div>}

      <div className={styles.content}>
        {/* FORM */}
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formHeader}>
            <h2>
              {editingId ? 'Edit Subcategory' : 'Add Subcategory'}
            </h2>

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
            Select Parent Category *
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              required
            >
              <option value="">Select Category</option>

              {categories.map((category) => (
                <option
                  key={category._id}
                  value={category._id}
                  disabled={category.isActive === false}
                >
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Subcategory Name *
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Example: Formal Shirts"
              required
            />
          </label>

          <label>
            Description
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Subcategory description"
              rows={3}
            />
          </label>

          <label>
            Subcategory Image URL
            <input
              name="image"
              value={form.image}
              onChange={handleChange}
              placeholder="https://example.com/image.jpg"
            />
          </label>

          {form.image && (
            <div className={styles.imagePreview}>
              <img
                src={form.image}
                alt="Subcategory preview"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            </div>
          )}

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
            Subcategory Active
          </label>

          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              name="showOnHomepage"
              checked={form.showOnHomepage}
              onChange={handleChange}
            />
            Show on Homepage
          </label>

          <button
            type="submit"
            className={styles.saveButton}
            disabled={saving || categories.length === 0}
          >
            {saving
              ? 'Saving...'
              : editingId
                ? 'UPDATE SUBCATEGORY'
                : 'CREATE SUBCATEGORY'}
          </button>

          {categories.length === 0 && (
            <p className={styles.helpText}>
              Pehle ek category create karein.
            </p>
          )}
        </form>

        {/* SUBCATEGORY LIST */}
        <div className={styles.list}>
          <div className={styles.listHeader}>
            <h2>All Subcategories</h2>

            <button
              type="button"
              onClick={loadSubcategories}
            >
              Refresh ↻
            </button>
          </div>

          <div className={styles.filter}>
            <label htmlFor="categoryFilter">
              Filter by Category
            </label>

            <select
              id="categoryFilter"
              value={filterCategory}
              onChange={(event) => setFilterCategory(event.target.value)}
            >
              <option value="all">All Categories</option>

              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className={styles.empty}>
              Loading subcategories...
            </div>
          ) : subcategories.length === 0 ? (
            <div className={styles.empty}>
              Abhi koi subcategory nahi hai.
            </div>
          ) : (
            <div className={styles.subcategoryList}>
              {subcategories.map((subcategory) => {
                const parentCategory =
                  subcategory.category?.name ||
                  categories.find(
                    (category) =>
                      category._id ===
                      (subcategory.category?._id ||
                        subcategory.category)
                  )?.name ||
                  'Category';

                return (
                  <article
                    className={styles.subcategoryCard}
                    key={subcategory._id}
                  >
                    <div className={styles.subcategoryImage}>
                      {subcategory.image ? (
                        <img
                          src={subcategory.image}
                          alt={subcategory.name}
                        />
                      ) : (
                        <span>AMW</span>
                      )}
                    </div>

                    <div className={styles.details}>
                      <h3>{subcategory.name}</h3>

                      <p>{parentCategory}</p>

                      <div className={styles.badges}>
                        <span
                          className={
                            subcategory.isActive
                              ? styles.active
                              : styles.inactive
                          }
                        >
                          {subcategory.isActive
                            ? 'ACTIVE'
                            : 'INACTIVE'}
                        </span>

                        {subcategory.showOnHomepage && (
                          <span className={styles.homeBadge}>
                            HOMEPAGE
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={styles.actions}>
                      <button
                        type="button"
                        onClick={() => handleEdit(subcategory)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatus(subcategory)}
                      >
                        {subcategory.isActive ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        className={styles.deleteButton}
                        onClick={() => handleDelete(subcategory)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}