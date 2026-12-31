import React, { useEffect, useState, useContext } from 'react';
import { canBackorder, maxQuantity } from '../../cart';
import { AppContext } from '../../context/AppContext';
import { findPage, sectionValues, siteValue } from '../../design';
import { productSlug, collectionSlug, LEGAL_PAGES } from '../../routing';
import { productsInCollection } from '../../catalog';
import { collectionLabel, collectionPicture, findCollection } from '../../collections';

export default function SEOManager({ activeTab, selectedProductId, legalPage, pageSlug }) {
  const { storeProducts: products, layout, storeSettings } = useContext(AppContext);
  const [currentCategory, setCurrentCategory] = useState('All');

  const siteName = storeSettings?.storeName || layout?.logoText || 'Store';
  const siteDomain = storeSettings?.domain || 'health-care-ecommerce.vercel.app';
  const baseOrigin = `https://${siteDomain}`;

  // Listen for category selection events from Navbar, Home, or Catalog
  useEffect(() => {
    const handleSelectCategory = (e) => {
      if (e.detail) {
        setCurrentCategory(e.detail);
      }
    };
    window.addEventListener('selectCategory', handleSelectCategory);
    window.addEventListener('catalogCategoryChanged', handleSelectCategory);
    return () => {
      window.removeEventListener('selectCategory', handleSelectCategory);
      window.removeEventListener('catalogCategoryChanged', handleSelectCategory);
    };
  }, []);

  // Reset category when leaving catalog page
  useEffect(() => {
    if (activeTab !== 'catalog') {
      setCurrentCategory('All');
    }
  }, [activeTab]);

  const selectedProduct = activeTab === 'catalog' && selectedProductId ? products.find(p => p.id === selectedProductId) : null;

  useEffect(() => {
    let title = `${siteName} - Home Care & Medical Equipment`;
    let description = `Shop medical equipment, hospital beds, wheelchairs, and clinical monitors online at ${siteName}.`;
    let canonicalUrl = `${baseOrigin}${window.location.pathname}`;
    const hero = sectionValues(layout, 'hero', storeSettings);
    const share = siteValue(layout, 'shareImage');
    let ogImage = /^https:\/\//.test(share) ? share : 'https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?w=1200';
    let ogType = 'website';
    
    let productSchema = null;
    let collectionSchema = null;

    if (selectedProduct) {
      // ================= 1. PRODUCT PAGE SEO =================
      const p = selectedProduct;
      title = p.seo?.title ? p.seo.title : `${p.title} | ${siteName}`;
      description = p.seo?.description || p.description?.substring(0, 160) || `Buy ${p.title} online at best price from ${siteName}.`;
      ogImage = p.image;
      ogType = 'og:product';
      canonicalUrl = `${baseOrigin}/products/${encodeURIComponent(productSlug(p))}`;

      // Google JSON-LD Product Schema
      productSchema = {
        '@context': 'https://schema.org/',
        '@type': 'Product',
        'name': p.title,
        'image': p.images || [p.image],
        'description': description,
        'sku': p.sku || `AC${p.id}`,
        'gtin': p.barcode || undefined,
        'mpn': p.sku || `AC${p.id}`,
        'brand': {
          '@type': 'Brand',
          'name': p.brand || siteName
        },
        'offers': {
          '@type': 'Offer',
          'url': canonicalUrl,
          'priceCurrency': storeSettings?.currencyCode || 'INR',
          'price': p.price,
          'priceValidUntil': '2027-12-31',
          'itemCondition': 'https://schema.org/NewCondition',
          'availability': canBackorder(p) && p.stock <= 0 ? 'https://schema.org/BackOrder' : maxQuantity(p) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          'seller': {
            '@type': 'Organization',
            'name': siteName
          }
        }
      };
    } else if (activeTab === 'catalog') {
      // ================= 2. COLLECTION / CATALOG PAGE SEO =================
      const collectionItem = findCollection(currentCategory, layout);
      const collectionName = collectionLabel(currentCategory, layout);
      const customSlug = collectionSlug(currentCategory, layout);

      if (currentCategory && currentCategory !== 'All') {
        title = collectionItem?.metaTitle ? collectionItem.metaTitle : `${collectionName} | ${siteName}`;
        description = collectionItem?.metaDescription || `Browse ${collectionName} and other home-care products at ${siteName}.`;
        canonicalUrl = `${baseOrigin}/collections/${customSlug}`;
      } else {
        title = `Full Catalog & Medical Equipment | ${siteName}`;
        description = `Browse hospital beds, wheelchairs, patient monitors, oxygen concentrators, and clinical consumables at ${siteName}.`;
        canonicalUrl = `${baseOrigin}/collections/all`;
      }

      // Filter products belonging to current collection
      const categoryProducts = productsInCollection(products, currentCategory, layout);
      const picture = collectionItem && collectionPicture(collectionItem, categoryProducts);
      if (/^https?:/.test(picture || '')) ogImage = picture;

      // Google JSON-LD Collection & ItemList Schema for Google Rich Snippets
      collectionSchema = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        'name': currentCategory !== 'All' ? collectionName : 'Full Product Catalog',
        'description': description,
        'url': canonicalUrl,
        'mainEntity': {
          '@type': 'ItemList',
          'numberOfItems': categoryProducts.length,
          'itemListElement': categoryProducts.map((p, index) => ({
            '@type': 'ListItem',
            'position': index + 1,
            'url': `${baseOrigin}/products/${encodeURIComponent(productSlug(p))}`,
            'name': p.title,
            'image': p.image,
            'offers': {
              '@type': 'Offer',
              'priceCurrency': storeSettings?.currencyCode || 'INR',
              'price': p.price
            }
          }))
        }
      };

    } else {
      // ================= 3. OTHER PAGES SEO =================
      switch (activeTab) {
        case 'services':
          title = `Care Services at Home in Chennai | ${siteName}`;
          description = `Home safety assessments, medical equipment setup and help finding a caregiver in Chennai, from ${siteName}.`;
          canonicalUrl = `${baseOrigin}/services`;
          break;
        case 'blog':
          title = `Caregiver Guide & Senior Health Blog | ${siteName}`;
          description = `Read expert caregiver guides, senior health tips, and buying guides from ${siteName}.`;
          canonicalUrl = `${baseOrigin}/blog`;
          break;
        case 'faq':
          title = `Help & FAQs | ${siteName}`;
          description = `Answers to common questions about orders, delivery, returns and equipment from ${siteName}.`;
          canonicalUrl = `${baseOrigin}/faq`;
          break;
        case 'track':
          title = `Track Your Order | ${siteName}`;
          description = `Check the delivery status of your ${siteName} order.`;
          canonicalUrl = `${baseOrigin}/track`;
          break;
        case 'checkout':
          title = `Checkout | ${siteName}`;
          canonicalUrl = `${baseOrigin}/checkout`;
          break;
        case 'legal':
          title = `${LEGAL_PAGES[legalPage] || 'Policies'} | ${siteName}`;
          description = `${LEGAL_PAGES[legalPage] || 'Store policies'} for ${siteName}.`;
          canonicalUrl = `${baseOrigin}/pages/${legalPage || ''}`;
          break;
        case 'page': {
          const page = findPage(layout, pageSlug);
          title = page && !page.hidden ? `${page.title} | ${siteName}` : `Page not found | ${siteName}`;
          description = page?.description || `${page?.title || 'Page'} at ${siteName}.`;
          canonicalUrl = `${baseOrigin}/pages/${pageSlug}`;
          break;
        }
        case 'notfound':
          title = `Page not found | ${siteName}`;
          break;
        case 'userPortal':
          title = `My Account & Orders | ${siteName}`;
          description = `Manage your ${siteName} account, track live orders, and check invoices.`;
          canonicalUrl = `${baseOrigin}/account`;
          break;
        default:
          title = siteValue(layout, 'siteTitle') || (hero.title ? `${hero.title} - ${siteName}` : `${siteName} - ${storeSettings?.slogan || 'Caring for your family'}`);
          description = siteValue(layout, 'siteDescription') || hero.text || `Medical equipment with doorstep setup from ${siteName}.`;
          canonicalUrl = baseOrigin;
      }
    }

    // 1. Update document title
    document.title = title;

    // Private and error pages should not appear in search results
    const noIndex = ['userPortal', 'checkout', 'track', 'notfound'].includes(activeTab) || (activeTab === 'page' && (findPage(layout, pageSlug)?.hidden ?? true));
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', noIndex ? 'noindex, follow' : 'index, follow');

    // 2. Helper to set meta tags dynamically
    const setMetaTag = (selector, attribute, value) => {
      let element = document.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        if (selector.includes('name=')) {
          element.setAttribute('name', selector.split('name="')[1].split('"')[0]);
        } else if (selector.includes('property=')) {
          element.setAttribute('property', selector.split('property="')[1].split('"')[0]);
        }
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };

    setMetaTag('meta[name="description"]', 'content', description);
    setMetaTag('meta[property="og:title"]', 'content', title);
    setMetaTag('meta[property="og:description"]', 'content', description);
    setMetaTag('meta[property="og:image"]', 'content', ogImage);
    setMetaTag('meta[property="og:url"]', 'content', canonicalUrl);
    setMetaTag('meta[property="og:type"]', 'content', ogType);
    setMetaTag('meta[name="twitter:card"]', 'content', 'summary_large_image');
    setMetaTag('meta[name="twitter:title"]', 'content', title);
    setMetaTag('meta[name="twitter:description"]', 'content', description);
    setMetaTag('meta[name="twitter:image"]', 'content', ogImage);

    const icon = siteValue(layout, 'siteIcon');
    const iconLink = document.querySelector('link[rel="icon"]');
    if (iconLink) {
      iconLink.dataset.usual ??= iconLink.getAttribute('href');
      iconLink.removeAttribute('type');
      iconLink.setAttribute('href', icon || iconLink.dataset.usual);
    }

    // 3. Update canonical link
    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    // 4. Inject Google JSON-LD Schema
    let schemaScript = document.getElementById('json-ld-schema');
    if (!schemaScript) {
      schemaScript = document.createElement('script');
      schemaScript.setAttribute('id', 'json-ld-schema');
      schemaScript.setAttribute('type', 'application/ld+json');
      document.head.appendChild(schemaScript);
    }

    const businessSchema = {
      '@context': 'https://schema.org',
      '@type': 'MedicalBusiness',
      'name': siteName,
      'image': 'https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?w=600',
      'telephone': storeSettings?.storePhone || '+91 93425 63200',
      'email': storeSettings?.storeEmail || 'support@aeoncare.in',
      'address': {
        '@type': 'PostalAddress',
        'streetAddress': `${storeSettings?.addressLine1 || ''} ${storeSettings?.addressLine2 || ''}`.trim(),
        'addressLocality': storeSettings?.city || 'Chennai',
        'addressRegion': storeSettings?.state || 'TN',
        'postalCode': storeSettings?.pincode || '600089',
        'addressCountry': storeSettings?.country || 'IN'
      },
      'priceRange': '₹₹'
    };

    const schemasToInject = [businessSchema];
    if (productSchema) schemasToInject.unshift(productSchema);
    if (collectionSchema) schemasToInject.unshift(collectionSchema);

    schemaScript.textContent = JSON.stringify(schemasToInject);

  }, [activeTab, legalPage, pageSlug, selectedProduct, currentCategory, products, layout, storeSettings, siteName, siteDomain, baseOrigin]);

  return null;
}
