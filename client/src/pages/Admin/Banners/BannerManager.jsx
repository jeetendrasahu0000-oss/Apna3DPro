import { useCallback, useEffect, useState } from 'react';

import {
  getAdminBanners,
  toggleBanner,
  deleteBanner,
} from '../../../services/bannerService.js';

import BannerForm from './BannerForm.jsx';
import styles from './BannerManager.module.css';

const BannerManager = () => {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [savingAction, setSavingAction] = useState('');

  const loadBanners = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const params = { placement: 'home-promo' };

      if (filter !== 'all') {
        params.status = filter;
      }

      const response = await getAdminBanners(params);

      setBanners(
        Array.isArray(response?.banners)
          ? response.banners
          : []
      );
    } catch (err) {
      setError(
        err.message || 'Unable to load promotional banners.'
      );
      setBanners([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const handleAddBanner = () => {
    setEditingBanner(null);
    setShowForm(true);
  };

  const handleEditBanner = (banner) => {
    setEditingBanner(banner);
    setShowForm(true);
  };

  const handleFormSuccess = async () => {
    setShowForm(false);
    setEditingBanner(null);
    await loadBanners();
  };

  const handleToggle = async (banner) => {
    try {
      setSavingAction(banner._id);

      await toggleBanner(
        banner._id,
        !banner.isActive
      );

      await loadBanners();
    } catch (err) {
      window.alert(
        err.message || 'Unable to update banner.'
      );
    } finally {
      setSavingAction('');
    }
  };

  const handleDelete = async (banner) => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate "${banner.title}"?`
    );

    if (!confirmed) return;

    try {
      setSavingAction(banner._id);

      await deleteBanner(banner._id);
      await loadBanners();
    } catch (err) {
      window.alert(
        err.message || 'Unable to delete banner.'
      );
    } finally {
      setSavingAction('');
    }
  };

  const formatDate = (date) => {
    if (!date) return '—';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return '—';
    }

    return parsedDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  if (showForm) {
    return (
      <BannerForm
        banner={editingBanner}
        onCancel={() => {
          setShowForm(false);
          setEditingBanner(null);
        }}
        onSuccess={handleFormSuccess}
      />
    );
  }

  return (
    <div className={styles.container}>

      {/* HEADER */}

      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>
            WEBSITE CONTENT
          </span>

          <h1>Promotional Banners</h1>

          <p>
            Manage homepage promotional banners.
          </p>
        </div>

        <button
          type="button"
          className={styles.addButton}
          onClick={handleAddBanner}
        >
          <span>＋</span>
          Add New Banner
        </button>
      </header>

      {/* STATS */}

      <div className={styles.stats}>
        <div className={styles.statCard}>
          <span>Total Banners</span>
          <strong>{banners.length}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Active Banners</span>
          <strong>
            {banners.filter((banner) => banner.isActive).length}
          </strong>
        </div>

        <div className={styles.statCard}>
          <span>Inactive Banners</span>
          <strong>
            {banners.filter((banner) => !banner.isActive).length}
          </strong>
        </div>
      </div>

      {/* FILTER */}

      <div className={styles.toolbar}>
        <div className={styles.filters}>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <span className={styles.placementLabel}>
            Homepage Promotional Banners
          </span>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={loadBanners}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className={styles.error}>
          <span>{error}</span>

          <button type="button" onClick={loadBanners}>
            Try Again
          </button>
        </div>
      )}

      {/* LOADING */}

      {loading ? (
        <div className={styles.loading}>
          <span className={styles.loader} />
          <p>Loading banners...</p>
        </div>
      ) : banners.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>▧</div>

          <h3>No banners found</h3>

          <p>
            Create your first homepage promotional banner.
          </p>

          <button
            type="button"
            onClick={handleAddBanner}
          >
            ＋ Create Banner
          </button>
        </div>
      ) : (

        /* HORIZONTAL TABLE */

        <div className={styles.tableCard}>
          <div className={styles.tableHeading}>
            <div>
              <h2>All Promotional Banners</h2>
              <p>{banners.length} banners available</p>
            </div>
          </div>

          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Banner</th>
                  <th>Title</th>
                  <th>Placement</th>
                  <th>Status</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Order</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {banners.map((banner) => (
                  <tr key={banner._id}>

                    {/* IMAGE */}

                    <td>
                      <div className={styles.bannerThumbnail}>
                        {banner.desktopImage ? (
                          <img
                            src={banner.desktopImage}
                            alt={banner.title || 'Banner'}
                            loading="lazy"
                          />
                        ) : (
                          <span>No Image</span>
                        )}
                      </div>
                    </td>

                    {/* TITLE */}

                    <td>
                      <div className={styles.titleCell}>
                        <strong>{banner.title}</strong>

                        {banner.subtitle && (
                          <small>{banner.subtitle}</small>
                        )}
                      </div>
                    </td>

                    {/* PLACEMENT */}

                    <td>
                      <span className={styles.placementBadge}>
                        Homepage
                      </span>
                    </td>

                    {/* STATUS */}

                    <td>
                      <span
                        className={`${styles.statusBadge} ${
                          banner.isActive
                            ? styles.active
                            : styles.inactive
                        }`}
                      >
                        {banner.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    {/* START DATE */}

                    <td>
                      <span className={styles.dateCell}>
                        {formatDate(banner.startDate)}
                      </span>
                    </td>

                    {/* END DATE */}

                    <td>
                      <span className={styles.dateCell}>
                        {formatDate(banner.endDate)}
                      </span>
                    </td>

                    {/* ORDER */}

                    <td>
                      <span className={styles.orderBadge}>
                        #{banner.sortOrder ?? 0}
                      </span>
                    </td>

                    {/* ACTIONS */}

                    <td>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={styles.editButton}
                          onClick={() => handleEditBanner(banner)}
                          disabled={savingAction === banner._id}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className={styles.toggleButton}
                          onClick={() => handleToggle(banner)}
                          disabled={savingAction === banner._id}
                        >
                          {savingAction === banner._id
                            ? 'Wait...'
                            : banner.isActive
                              ? 'Deactivate'
                              : 'Activate'}
                        </button>

                        <button
                          type="button"
                          className={styles.deleteButton}
                          onClick={() => handleDelete(banner)}
                          disabled={
                            savingAction === banner._id ||
                            !banner.isActive
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default BannerManager;