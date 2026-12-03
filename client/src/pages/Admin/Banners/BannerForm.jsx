import { useEffect, useRef, useState } from 'react';

import {
  createBanner,
  updateBanner,
} from '../../../services/bannerService.js';

import { api } from '../../../api/client.js';

import styles from './BannerForm.module.css';

const initialForm = {
  title: '',
  subtitle: '',
  description: '',
  desktopImage: '',
  mobileImage: '',
  link: '',
  buttonText: 'Shop Now',
  placement: 'home-promo',
  sortOrder: 0,
  startDate: '',
  endDate: '',
  seo: {
    metaTitle: '',
    metaDescription: '',
  },
};

const toDateTimeLocal = (value) => {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

const BannerForm = ({ banner, onCancel, onSuccess }) => {
  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(false);
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);

  const [error, setError] = useState('');
  const [previewMode, setPreviewMode] = useState('desktop');

  const desktopInputRef = useRef(null);
  const mobileInputRef = useRef(null);

  const isEditing = Boolean(banner?._id);

  // ---------------------------------------------
  // LOAD BANNER FOR EDITING
  // ---------------------------------------------

  useEffect(() => {
    if (!banner) {
      setForm(initialForm);
      return;
    }

    setForm({
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      description: banner.description || '',

      desktopImage: banner.desktopImage || '',
      mobileImage: banner.mobileImage || '',

      link: banner.link || '',
      buttonText: banner.buttonText || 'Shop Now',

      placement: 'home-promo',

      sortOrder: banner.sortOrder ?? 0,

      startDate: toDateTimeLocal(banner.startDate),
      endDate: toDateTimeLocal(banner.endDate),

      seo: {
        metaTitle: banner.seo?.metaTitle || '',
        metaDescription: banner.seo?.metaDescription || '',
      },
    });
  }, [banner]);

  // ---------------------------------------------
  // HANDLE INPUT CHANGE
  // ---------------------------------------------

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // ---------------------------------------------
  // HANDLE SEO CHANGE
  // ---------------------------------------------

  const handleSeoChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      seo: {
        ...previous.seo,
        [name]: value,
      },
    }));
  };

  // ---------------------------------------------
  // UPLOAD IMAGE TO CLOUDINARY
  // ---------------------------------------------

  const uploadImage = async (event, imageType) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError('');

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      event.target.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be less than 10 MB.');
      event.target.value = '';
      return;
    }

    const setUploading =
      imageType === 'desktop'
        ? setUploadingDesktop
        : setUploadingMobile;

    const fieldName =
      imageType === 'desktop'
        ? 'desktopImage'
        : 'mobileImage';

    try {
      setUploading(true);

      const data = new FormData();
      data.append('image', file);

      const response = await api('/banners/upload-image', {
        method: 'POST',
        body: data,
      });

      if (!response?.url) {
        throw new Error('Image upload response is invalid.');
      }

      setForm((previous) => ({
        ...previous,
        [fieldName]: response.url,
      }));
    } catch (err) {
      setError(err.message || 'Unable to upload banner image.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  // ---------------------------------------------
  // REMOVE IMAGE
  // ---------------------------------------------

  const removeImage = (fieldName) => {
    setForm((previous) => ({
      ...previous,
      [fieldName]: '',
    }));
  };

  // ---------------------------------------------
  // SUBMIT BANNER
  // ---------------------------------------------

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError('');

    if (!form.title.trim()) {
      setError('Please enter banner title.');
      return;
    }

    if (!form.desktopImage.trim()) {
      setError('Please upload or enter desktop banner image.');
      return;
    }

    if (
      form.startDate &&
      form.endDate &&
      new Date(form.endDate) < new Date(form.startDate)
    ) {
      setError('End date cannot be before start date.');
      return;
    }

    const payload = {
      ...form,

      title: form.title.trim(),

      desktopImage: form.desktopImage.trim(),
      mobileImage: form.mobileImage.trim(),

      placement: 'home-promo',

      sortOrder: Number(form.sortOrder) || 0,

      startDate: form.startDate
        ? new Date(form.startDate).toISOString()
        : null,

      endDate: form.endDate
        ? new Date(form.endDate).toISOString()
        : null,
    };

    try {
      setLoading(true);

      if (isEditing) {
        await updateBanner(banner._id, payload);
      } else {
        await createBanner(payload);
      }

      onSuccess?.();
    } catch (err) {
      setError(err.message || 'Unable to save banner.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------------------------
  // PREVIEW SETTINGS
  // ---------------------------------------------

  const previewImage =
    previewMode === 'mobile' && form.mobileImage
      ? form.mobileImage
      : form.desktopImage;

  const isUploading = uploadingDesktop || uploadingMobile;

  // ---------------------------------------------
  // RENDER
  // ---------------------------------------------

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>WEBSITE CONTENT</span>

          <h1>
            {isEditing ? 'Edit Promotional Banner' : 'Create Promotional Banner'}
          </h1>

          <p>
            Manage promotional banners displayed on your homepage.
          </p>
        </div>

        <button
          type="button"
          className={styles.backButton}
          onClick={onCancel}
          disabled={loading || isUploading}
        >
          ← Back
        </button>
      </div>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className={styles.layout}>
          <div className={styles.formColumn}>

            {/* BASIC INFORMATION */}

            <section className={styles.card}>
              <h2>Basic Information</h2>

              <div className={styles.field}>
                <label>Banner Title *</label>

                <input
                  type="text"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Example: New Collection 2026"
                  maxLength={150}
                  required
                />
              </div>

              <div className={styles.field}>
                <label>Subtitle</label>

                <input
                  type="text"
                  name="subtitle"
                  value={form.subtitle}
                  onChange={handleChange}
                  placeholder="Discover our latest collection"
                  maxLength={200}
                />
              </div>

              <div className={styles.field}>
                <label>Description</label>

                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Write banner description..."
                  rows={4}
                  maxLength={500}
                />
              </div>
            </section>

            {/* BANNER IMAGES */}

            <section className={styles.card}>
              <h2>Banner Images</h2>

              <p className={styles.helpText}>
                Computer se image upload karein ya image URL paste karein.
                Uploaded images Cloudinary par save hongi.
              </p>

              {/* DESKTOP IMAGE */}

              <div className={styles.field}>
                <label>Desktop Banner Image *</label>

                <input
                  ref={desktopInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) => uploadImage(event, 'desktop')}
                />

                <button
                  type="button"
                  className={styles.uploadButton}
                  onClick={() => desktopInputRef.current?.click()}
                  disabled={uploadingDesktop || loading}
                >
                  {uploadingDesktop
                    ? 'Uploading Desktop Image...'
                    : '↑ Upload Desktop Image'}
                </button>

                <input
                  type="url"
                  name="desktopImage"
                  value={form.desktopImage}
                  onChange={handleChange}
                  placeholder="Or paste desktop image URL"
                  required
                />

                {form.desktopImage && (
                  <div className={styles.uploadPreview}>
                    <img
                      src={form.desktopImage}
                      alt="Desktop banner"
                    />

                    <button
                      type="button"
                      onClick={() => removeImage('desktopImage')}
                      disabled={loading}
                    >
                      Remove Desktop Image
                    </button>
                  </div>
                )}
              </div>

              {/* MOBILE IMAGE */}

              <div className={styles.field}>
                <label>Mobile Banner Image</label>

                <input
                  ref={mobileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) => uploadImage(event, 'mobile')}
                />

                <button
                  type="button"
                  className={styles.uploadButton}
                  onClick={() => mobileInputRef.current?.click()}
                  disabled={uploadingMobile || loading}
                >
                  {uploadingMobile
                    ? 'Uploading Mobile Image...'
                    : '↑ Upload Mobile Image'}
                </button>

                <input
                  type="url"
                  name="mobileImage"
                  value={form.mobileImage}
                  onChange={handleChange}
                  placeholder="Or paste mobile image URL"
                />

                {form.mobileImage && (
                  <div className={styles.uploadPreview}>
                    <img
                      src={form.mobileImage}
                      alt="Mobile banner"
                    />

                    <button
                      type="button"
                      onClick={() => removeImage('mobileImage')}
                      disabled={loading}
                    >
                      Remove Mobile Image
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* BUTTON AND LINK */}

            <section className={styles.card}>
              <h2>Button & Navigation</h2>

              <div className={styles.field}>
                <label>Button Text</label>

                <input
                  type="text"
                  name="buttonText"
                  value={form.buttonText}
                  onChange={handleChange}
                  placeholder="Shop Now"
                  maxLength={40}
                />
              </div>

              <div className={styles.field}>
                <label>Destination Link</label>

                <input
                  type="text"
                  name="link"
                  value={form.link}
                  onChange={handleChange}
                  placeholder="/shop or /shop?cat=tshirt"
                />
              </div>
            </section>

            {/* DISPLAY SETTINGS */}

            <section className={styles.card}>
              <h2>Display Settings</h2>

              <div className={styles.field}>
                <label>Banner Placement</label>

                <input
                  type="text"
                  value="Homepage Promotional Banner"
                  disabled
                  readOnly
                />

                <small>
                  Promotional banners automatically appear in the homepage
                  promotional banner section.
                </small>
              </div>

              <div className={styles.field}>
                <label>Display Order</label>

                <input
                  type="number"
                  name="sortOrder"
                  value={form.sortOrder}
                  onChange={handleChange}
                  min="0"
                />

                <small>
                  Lower number means higher display priority.
                </small>
              </div>
            </section>

            {/* SCHEDULING */}

            <section className={styles.card}>
              <h2>Schedule Banner</h2>

              <div className={styles.field}>
                <label>Start Date & Time</label>

                <input
                  type="datetime-local"
                  name="startDate"
                  value={form.startDate}
                  onChange={handleChange}
                />
              </div>

              <div className={styles.field}>
                <label>End Date & Time</label>

                <input
                  type="datetime-local"
                  name="endDate"
                  value={form.endDate}
                  onChange={handleChange}
                />
              </div>

              <small>
                Blank dates mean the banner has no date restriction.
              </small>
            </section>

            {/* SEO */}

            <section className={styles.card}>
              <h2>SEO Settings</h2>

              <div className={styles.field}>
                <label>Meta Title</label>

                <input
                  type="text"
                  name="metaTitle"
                  value={form.seo.metaTitle}
                  onChange={handleSeoChange}
                  maxLength={70}
                  placeholder="Banner SEO title"
                />
              </div>

              <div className={styles.field}>
                <label>Meta Description</label>

                <textarea
                  name="metaDescription"
                  value={form.seo.metaDescription}
                  onChange={handleSeoChange}
                  rows={3}
                  maxLength={160}
                  placeholder="Banner SEO description"
                />
              </div>
            </section>

            {/* ACTION BUTTONS */}

            <div className={styles.formActions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={onCancel}
                disabled={loading || isUploading}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={styles.saveButton}
                disabled={loading || isUploading}
              >
                {loading
                  ? 'Saving...'
                  : isUploading
                    ? 'Uploading Image...'
                    : isEditing
                      ? 'Update Banner'
                      : 'Create Banner'}
              </button>
            </div>
          </div>

          {/* LIVE PREVIEW */}

          <aside className={styles.previewColumn}>
            <section className={styles.previewCard}>
              <h2>Live Preview</h2>

              <div className={styles.previewTabs}>
                <button
                  type="button"
                  className={
                    previewMode === 'desktop'
                      ? styles.selectedTab
                      : ''
                  }
                  onClick={() => setPreviewMode('desktop')}
                >
                  Desktop
                </button>

                <button
                  type="button"
                  className={
                    previewMode === 'mobile'
                      ? styles.selectedTab
                      : ''
                  }
                  onClick={() => setPreviewMode('mobile')}
                >
                  Mobile
                </button>
              </div>

              <div
                className={
                  previewMode === 'mobile'
                    ? styles.mobilePreview
                    : styles.desktopPreview
                }
              >
                {previewImage ? (
                  <img
                    src={previewImage}
                    alt="Promotional banner preview"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className={styles.imagePlaceholder}>
                    Banner image preview
                  </div>
                )}

                <div className={styles.previewOverlay}>
                  <h3>{form.title || 'Your Banner Title'}</h3>

                  <p>{form.subtitle || 'Your banner subtitle'}</p>

                  {form.buttonText && (
                    <span>{form.buttonText}</span>
                  )}
                </div>
              </div>

              <div className={styles.previewInfo}>
                <span>
                  Placement: Homepage Promotional Banner
                </span>

                <span>
                  Order: {form.sortOrder || 0}
                </span>
              </div>
            </section>
          </aside>
        </div>
      </form>
    </div>
  );
};

export default BannerForm;