import React, { useContext, useEffect, useMemo, useState } from 'react';
import { collectionProblem, isInCollection, slugify, storeCollections } from '../../collections';
import { changedFields } from '../../storeSettings';
import { readImage } from './readImage';
import { AppContext } from '../../context/AppContext';
import { canBackorder, hasOptions } from '../../cart';
import { isPublished } from '../../catalog';
import ProductOptions, { optionsProblem } from './ProductOptions';
import { productsFromCsv } from '../../productCsv';
import { inTab, PAGE_SIZE, productMatches, PRODUCT_SORTS, PRODUCT_TABS, isLowStock, isSoldOut, tabCounts } from '../../adminLists';
import { unsaved } from '../../adminRoutes';
import { productSlug } from '../../routing';
import { BulkBar, PageHead, Pager, SearchField, Tabs, Tick, TickAll } from './ListTools';
import DescriptionEditor from './DescriptionEditor';
import ProductPhoto from '../Storefront/ProductPhoto';
import BulkPriceEditor, { bulkProblem } from './BulkPriceEditor';
import { Plus, Edit2, Trash2, Eye, ArrowLeft, Upload, Download, FileText, CheckCircle, ChevronUp, ChevronDown, ChevronLeft, Star, X } from 'lucide-react';

const plainText = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export default function Products({ startWith }) {
  const { products, addProduct, updateProduct, updateProducts, deleteProduct, importProducts, updateStockFromImport, productCosts, storeSettings, layout, updateLayout, showConfirm, showToast } = useContext(AppContext);
  
  // Navigation & list filters
  const [selectedProductId, setSelectedProductId] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [tab, setTab] = useState(startWith?.tab || 'all');
  const [sort, setSort] = useState('none');
  const [page, setPage] = useState(0);
  const [chosen, setChosen] = useState(() => new Set());

  // The same collections the website shows. A product's category can name one of them.
  const collections = storeCollections(layout);
  const categoryValue = (c) => c.department || c.name;
  const collectionNamesOf = (p) => storeCollections(layout).filter(c => isInCollection(p, c)).map(c => c.name);
  const namesById = useMemo(
    () => new Map(products.map(p => [p.id, storeCollections(layout).filter(c => isInCollection(p, c)).map(c => c.name)])),
    [products, layout]
  );

  // Shopify-style state fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('AyuMedCare');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [allowBackorder, setAllowBackorder] = useState(false);
  const [specificationsText, setSpecificationsText] = useState('');

  const [options, setOptions] = useState([]); // sizes, packs or colours: see ProductOptions
  const [optionName, setOptionName] = useState('Size');
  const [bulk, setBulk] = useState([]); // lower prices for larger quantities: see BulkPriceEditor
  const [price, setPrice] = useState(0);
  const [mrp, setMrp] = useState(0);
  const [gstRate, setGstRate] = useState(''); // empty: the store's default rate
  const [hsnCode, setHsnCode] = useState('');
  const [offerTag, setOfferTag] = useState('');
  
  // Multiple images state array
  const [images, setImages] = useState([]);
  
  const [stock, setStock] = useState(10);
  const [lowStockThreshold, setLowStockThreshold] = useState(3);
  
  // Rentable & specs details
  const [isRentable, setIsRentable] = useState(false);
  const [rentDaily, setRentDaily] = useState(0);
  const [rentWeekly, setRentWeekly] = useState(0);
  const [rentMonthly, setRentMonthly] = useState(0);
  const [securityDeposit, setSecurityDeposit] = useState(0);

  // SEO metadata fields
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDesc, setSeoDesc] = useState('');
  const [seoSlug, setSeoSlug] = useState('');
  const [imageAlt, setImageAlt] = useState('');

  // Right sidebar fields
  const [status, setStatus] = useState('Active'); // Active | Draft | Archived
  const [vendor, setVendor] = useState('AyuMedCare');
  const [productType, setProductType] = useState('None');
  const [tags, setTags] = useState('');

  // Image Selector Modal
  const [showImageModal, setShowImageModal] = useState(false);

  const selectedProduct = products.find(p => p.id === selectedProductId);

  // Load editor details
  const handleStartEdit = (prod) => {
    setSelectedProductId(prod.id);
    setIsAddingNew(false);
    
    setTitle(prod.title);
    setDescription(prod.description || '');
    setCategory(prod.category);
    setBrand(prod.brand || 'AyuMedCare');
    setSku(prod.sku || `AC${prod.id ? String(prod.id).replace(/\D/g, '') || '9983' : '9983'}`);
    setBarcode(prod.barcode || '');
    setAllowBackorder(canBackorder(prod));

    // Convert specs object array or text to copy-pasteable format
    setSpecificationsText(
      prod.specificationsText || 
      (Array.isArray(prod.specifications) ? prod.specifications.map(s => `• ${s.name}: ${s.value}`).join('\n') : String(prod.specifications || ''))
    );

    setOptions(Array.isArray(prod.options) ? prod.options : []);
    setOptionName(prod.optionName || 'Size');
    setBulk(Array.isArray(prod.bulkPrices) ? prod.bulkPrices : []);
    setPrice(prod.price);
    setMrp(prod.mrp || 0);
    setGstRate(prod.gstRate ?? '');
    setHsnCode(prod.hsnCode || '');
    setOfferTag(prod.offerTag || '');
    
    // Load multiple images or fallback to single image array
    const loadedImgs = Array.isArray(prod.images) && prod.images.length > 0 
      ? prod.images 
      : (prod.image ? [prod.image] : []);
    setImages(loadedImgs);

    setStock(prod.stock);
    setLowStockThreshold(prod.lowStockThreshold || 3);
    
    setIsRentable(prod.isRentable || false);
    setRentDaily(prod.rentRates?.daily || 0);
    setRentWeekly(prod.rentRates?.weekly || 0);
    setRentMonthly(prod.rentRates?.monthly || 0);
    setSecurityDeposit(prod.securityDeposit || 0);

    setSeoTitle(prod.seo?.title || prod.title);
    setSeoDesc(prod.seo?.description || (prod.description ? plainText(prod.description).substring(0, 150) : ''));
    setSeoSlug(prod.seo?.slug || prod.handle || slugify(prod.title)); // its address right now
    setImageAlt(prod.seo?.imageAlt || prod.title);

    setStatus(prod.status || (prod.stock > 0 || canBackorder(prod) ? 'Active' : 'Draft'));
    setVendor(prod.brand || 'AyuMedCare');
    setProductType(prod.productType || 'None');
    setTags(Array.isArray(prod.tags) ? prod.tags.join(', ') : prod.tags || '');
  };

  const handleStartAdd = () => {
    setIsAddingNew(true);
    setSelectedProductId('');

    setTitle('');
    setDescription('');
    setCategory('');
    setBrand('AyuMedCare');
    setSku(`AC${Math.floor(1000 + Math.random() * 9000)}`);
    setBarcode('');
    setAllowBackorder(false);
    setSpecificationsText('');

    setOptions([]);
    setOptionName('Size');
    setBulk([]);
    setPrice(0);
    setMrp(0);
    setGstRate('');
    setHsnCode('');
    setOfferTag('');
    setImages([]);
    setStock(0);
    setLowStockThreshold(3);
    
    setIsRentable(false);
    setRentDaily(0);
    setRentWeekly(0);
    setRentMonthly(0);
    setSecurityDeposit(0);

    setSeoTitle('');
    setSeoDesc('');
    setSeoSlug('');
    setImageAlt('');

    setStatus('Active');
    setVendor('AyuMedCare');
    setProductType('None');
    setTags('');
  };

  // Multiple media upload supporting multiple files
  const handleJpgMediaUpload = async (e) => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    try {
      const added = await Promise.all(files.map(file => readImage(file)));
      setImages(prev => [...prev, ...added]);
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    }
  };

  // Choosing a collection puts the product there even if it was taken out by hand before
  const withCategory = (p) => (p.notInCollections?.includes(p.category)
    ? { ...p, notInCollections: p.notInCollections.filter(c => c !== p.category) } : p);

  const formValues = () => ({
      title,
      description,
      category,
      brand,
      sku: sku || `AC${Math.floor(1000 + Math.random() * 9000)}`,
      barcode: barcode || '',
      inventoryPolicy: allowBackorder ? 'continue' : 'deny',
      specificationsText: specificationsText || '',
      specifications: specificationsText 
        ? specificationsText.split('\n').filter(l => l.trim()).map(line => {
            const clean = line.replace(/^[•\-\*]\s*/, '');
            const parts = clean.split(':');
            if (parts.length > 1) {
              return { name: parts[0].trim(), value: parts.slice(1).join(':').trim() };
            }
            return { name: 'Feature', value: clean };
          })
        : [],
      productType: productType || 'None',
      // With options, the first one's price is the product's own (lists, search engines, exports)
      price: Number(options.length ? options[0].price : price),
      mrp: Number(options.length ? options[0].mrp : mrp) || 0,
      options: options.map(o => ({ name: String(o.name).trim(), price: Number(o.price) || 0, mrp: Number(o.mrp) || 0, soldOut: !!o.soldOut })),
      optionName: optionName.trim() || 'Size',
      bulkPrices: bulk.map(t => ({ qty: Number(t.qty), off: Number(t.off) })),
      gstRate: gstRate === '' ? null : Number(gstRate),
      hsnCode: hsnCode.trim(),
      offerTag: offerTag ? offerTag.trim() : '',
      
      // Save primary image and complete images array
      image: images[0] || '',
      images,
      
      status: status || 'Active',
      stock: Number(stock),
      lowStockThreshold: Number(lowStockThreshold),
      isRentable,
      rentRates: isRentable ? { daily: Number(rentDaily), weekly: Number(rentWeekly), monthly: Number(rentMonthly) } : { daily: 0, weekly: 0, monthly: 0 },
      securityDeposit: isRentable ? Number(securityDeposit) : 0,
      seo: {
        title: seoTitle || title,
        description: seoDesc || plainText(description).substring(0, 150),
        slug: seoSlug || slugify(title),
        imageAlt: imageAlt || title
      },
      tags: tags.trim()
    });

  // What the form held when the product was opened: only fields changed since then are saved
  const [opened, setOpened] = useState(null); // { id, values }
  useEffect(() => {
    setOpened(selectedProductId ? { id: selectedProductId, values: formValues() } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProductId]);
  const isDirty = isAddingNew ? !!(title || description || images.length)
    : !!selectedProductId && opened?.id === selectedProductId && Object.keys(changedFields(opened.values, formValues())).length > 0;
  useEffect(() => {
    unsaved.current = isDirty;
    return () => { unsaved.current = false; };
  }, [isDirty]);
  const askFirst = (action) => (isDirty
    ? showConfirm('Leave without saving?', 'What you changed on this product has not been saved.', action, 'Leave', 'Stay')
    : action());
  const closeEditor = () => { setSelectedProductId(''); setIsAddingNew(false); };

  // Opened from another screen: { productId } or { add: true }
  const [toOpen, setToOpen] = useState(startWith?.productId || '');
  useEffect(() => { if (startWith?.add) handleStartAdd(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const product = toOpen && products.find(p => p.id === toOpen);
    if (product) { setToOpen(''); handleStartEdit(product); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toOpen, products]);

  const fullPrices = options.length ? options.map(o => Number(o.price) || 0) : [Number(price) || 0];
  const handleSaveProduct = async (e) => {
    if (e) e.preventDefault();
    const wrong = optionsProblem(options);
    if (wrong) return showToast(`Error: ${wrong}`, 'error');
    if (!title || (!options.length && price <= 0)) return showToast('Error: enter a title and a sale price.', 'error');
    const wrongBulk = bulkProblem(bulk, fullPrices);
    if (wrongBulk) return showToast(`Error: ${wrongBulk}`, 'error');
    if (isAddingNew && !images.length) return showToast('Error: add at least one photo.', 'error');

    const values = formValues();
    let saved;
    setSaving(true);
    if (isAddingNew) {
      saved = await addProduct(values);
    } else {
      const changes = changedFields(opened?.id === selectedProductId ? opened.values : null, values);
      if ('category' in changes) {
        const placed = withCategory({ ...selectedProduct, category });
        if (placed.notInCollections !== selectedProduct.notInCollections) changes.notInCollections = placed.notInCollections;
      }
      saved = !Object.keys(changes).length || await updateProduct({ ...changes, id: selectedProduct.id });
    }
    setSaving(false);
    if (!saved) return; // the reason has been shown; the form keeps what was typed
    if (isAddingNew) closeEditor();
    else setOpened({ id: selectedProductId, values });
    showToast(status === 'Active' ? 'Product saved. The website now shows it.' : `Product saved as ${status}, so the website does not show it.`);
  };

  const handleTitleChange = (e) => {
    const val = e.target.value;
    setTitle(val);
    // A product already on the website keeps its address when its title changes
    if (isAddingNew && (!seoSlug || seoSlug === slugify(title))) setSeoSlug(slugify(val));
  };

  // CSV Import Modal & Parsing state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importedParsedRows, setImportedParsedRows] = useState([]);
  const [importStatusMsg, setImportStatusMsg] = useState('');
  const [importHasStock, setImportHasStock] = useState(false); // the file has stock and backorder columns

  // Official Shopify CSV Template Column Headers
  const SHOPIFY_CSV_HEADERS = [
    'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Product Category', 'Type', 'Tags', 'Published',
    'Option1 Name', 'Option1 Value', 'Option1 Linked To', 'Option2 Name', 'Option2 Value', 'Option2 Linked To',
    'Option3 Name', 'Option3 Value', 'Option3 Linked To', 'Variant SKU', 'Variant Grams', 'Variant Inventory Tracker',
    'Variant Inventory Qty', 'Variant Inventory Policy', 'Variant Fulfillment Service', 'Variant Price', 'Variant Compare At Price',
    'Variant Requires Shipping', 'Variant Taxable', 'Unit Price Total Measure', 'Unit Price Total Measure Unit',
    'Unit Price Base Measure', 'Unit Price Base Measure Unit', 'Variant Barcode', 'Image Src', 'Image Position',
    'Image Alt Text', 'Gift Card', 'SEO Title', 'SEO Description', 'Google Shopping / Google Product Category',
    'Google Shopping / Gender', 'Google Shopping / Age Group', 'Google Shopping / MPN', 'Google Shopping / Condition',
    'Google Shopping / Custom Product', 'Google Shopping / Custom Label 0', 'Google Shopping / Custom Label 1',
    'Google Shopping / Custom Label 2', 'Google Shopping / Custom Label 3', 'Google Shopping / Custom Label 4',
    'Google: Custom Product (product.metafields.mm-google-shopping.custom_product)',
    'Product rating count (product.metafields.reviews.rating_count)',
    'Absorbency level (product.metafields.shopify.absorbency-level)',
    'Accessory size (product.metafields.shopify.accessory-size)',
    'Age group (product.metafields.shopify.age-group)',
    'Attachment type (product.metafields.shopify.attachment-type)',
    'Bedding size (product.metafields.shopify.bedding-size)',
    'Body area (product.metafields.shopify.body-area)',
    'Closure type (product.metafields.shopify.closure-type)',
    'Color (product.metafields.shopify.color-pattern)',
    'Compatible patient profile (product.metafields.shopify.compatible-patient-profile)',
    'Control type (product.metafields.shopify.control-type)',
    'Diaper size (product.metafields.shopify.diaper-size)',
    'Diaper type (product.metafields.shopify.diaper-type)',
    'Display technology (product.metafields.shopify.display-technology)',
    'Disposable glove features (product.metafields.shopify.disposable-glove-features)',
    'Evaporation technology (product.metafields.shopify.evaporation-technology)',
    'Fabric (product.metafields.shopify.fabric)',
    'Furniture/Fixture material (product.metafields.shopify.furniture-fixture-material)',
    'Handwear material (product.metafields.shopify.handwear-material)',
    'Material (product.metafields.shopify.material)',
    'Mobility/Accessibility equipment features (product.metafields.shopify.mobility-accessibility-equipment-features)',
    'Mounting type (product.metafields.shopify.mounting-type)',
    'Nebulizer design (product.metafields.shopify.nebulizer-design)',
    'Nebulizer technology (product.metafields.shopify.nebulizer-technology)',
    'Power source (product.metafields.shopify.power-source)',
    'Size (product.metafields.shopify.size)',
    'Stair lifts control type (product.metafields.shopify.stair-lifts-control-type)',
    'Staircase type (product.metafields.shopify.staircase-type)',
    'Support/Brace material (product.metafields.shopify.support-brace-material)',
    'Target gender (product.metafields.shopify.target-gender)',
    'Temperature measurement (product.metafields.shopify.temperature-measurement)',
    'Test sample (product.metafields.shopify.test-sample)',
    'Transfer boards surface type (product.metafields.shopify.transfer-boards-surface-type)',
    'Treatment objective (product.metafields.shopify.treatment-objective)',
    'Usage type (product.metafields.shopify.usage-type)',
    'Wheelchair type (product.metafields.shopify.wheelchair-type)',
    'Variant Image', 'Variant Weight Unit', 'Variant Tax Code', 'Cost per item', 'Status'
  ];

  const escapeCsvVal = (val) => {
    if (val === null || val === undefined) return '""';
    const cleanStr = String(val).replace(/"/g, '""');
    return `"${cleanStr}"`;
  };

  // Export active catalog to Shopify CSV template
  const handleExportProductsCsv = (list) => {
    let csvStr = SHOPIFY_CSV_HEADERS.map(escapeCsvVal).join(',') + '\r\n';

    list.forEach(p => {
      const row = new Array(SHOPIFY_CSV_HEADERS.length).fill('""');
      row[0] = escapeCsvVal(p.handle || p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      row[1] = escapeCsvVal(p.title || '');
      row[2] = escapeCsvVal(p.description || '');
      row[3] = escapeCsvVal(p.brand || 'AyuMedCare');
      row[4] = escapeCsvVal(p.category || '');
      row[5] = escapeCsvVal(p.category || '');
      row[6] = escapeCsvVal(p.tags || '');
      row[7] = escapeCsvVal(p.status === 'Draft' ? 'FALSE' : 'TRUE');
      const sizes = hasOptions(p) ? p.options : [];
      row[8] = escapeCsvVal(sizes.length ? p.optionName || 'Size' : 'Title');
      row[9] = escapeCsvVal(sizes.length ? sizes[0].name : 'Default Title');
      row[17] = escapeCsvVal(p.sku || '');
      row[20] = escapeCsvVal(p.stock ?? '');
      row[21] = escapeCsvVal(canBackorder(p) ? 'continue' : 'deny');
      row[23] = escapeCsvVal((sizes[0] || p).price || 0);
      row[24] = escapeCsvVal((sizes[0] || p).mrp || 0);
      row[31] = escapeCsvVal(p.barcode || '');
      const photos = p.images?.length ? p.images : [p.image].filter(Boolean);
      row[32] = escapeCsvVal(photos[0] || '');
      row[33] = escapeCsvVal(photos.length ? 1 : '');
      row[89] = escapeCsvVal(productCosts[p.id] ?? p.costPrice ?? '');
      row[90] = escapeCsvVal(p.status ? p.status.toLowerCase() : 'active');

      csvStr += row.join(',') + '\r\n';
      // Like Shopify: a row of its own for every other size and photo
      sizes.slice(1).forEach(o => {
        const extra = new Array(SHOPIFY_CSV_HEADERS.length).fill('""');
        extra[0] = row[0];
        extra[9] = escapeCsvVal(o.name);
        extra[23] = escapeCsvVal(o.price);
        extra[24] = escapeCsvVal(o.mrp || 0);
        csvStr += extra.join(',') + '\r\n';
      });
      photos.slice(1).forEach((photo, i) => {
        const extra = new Array(SHOPIFY_CSV_HEADERS.length).fill('""');
        extra[0] = row[0];
        extra[32] = escapeCsvVal(photo);
        extra[33] = escapeCsvVal(i + 2);
        csvStr += extra.join(',') + '\r\n';
      });
    });

    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `products_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download empty/sample Shopify CSV template
  const handleDownloadSampleCsv = () => {
    let csvStr = SHOPIFY_CSV_HEADERS.map(escapeCsvVal).join(',') + '\r\n';

    // Sample Row 1
    const row1 = new Array(SHOPIFY_CSV_HEADERS.length).fill('""');
    row1[0] = escapeCsvVal('oxygen-concentrator-5l');
    row1[1] = escapeCsvVal('Oxygen Concentrator 5L');
    row1[2] = escapeCsvVal('<p>Medical grade 5L continuous oxygen concentrator.</p>');
    row1[3] = escapeCsvVal('AyuMedCare');
    row1[4] = escapeCsvVal('Medical Devices');
    row1[5] = escapeCsvVal('Medical Devices');
    row1[6] = escapeCsvVal('oxygen, respiratory');
    row1[7] = escapeCsvVal('TRUE');
    row1[8] = escapeCsvVal('Title');
    row1[9] = escapeCsvVal('Default Title');
    row1[17] = escapeCsvVal('OX-CONC-5L');
    row1[20] = escapeCsvVal('15');
    row1[23] = escapeCsvVal('34999');
    row1[24] = escapeCsvVal('45000');
    row1[31] = escapeCsvVal('8901234567890');
    row1[32] = escapeCsvVal('https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600');
    row1[89] = escapeCsvVal('28000');
    row1[90] = escapeCsvVal('active');
    csvStr += row1.join(',') + '\r\n';

    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `shopify_products_template.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Handle uploaded CSV file parsing
  const handleSelectCsvFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImportFile(file);
    setImportStatusMsg('Parsing CSV rows...');

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const rawText = evt.target.result;
        const { products: rows, hasStock, problem } = productsFromCsv(rawText);
        setImportedParsedRows(rows);
        setImportHasStock(hasStock);
        setImportStatusMsg(problem || `Found ${rows.length} ${rows.length === 1 ? 'product' : 'products'}. Products already in the shop change only where the file has a value. Products with sizes keep their prices unless the file lists the sizes.`);
      } catch (err) {
        console.error(err);
        setImportStatusMsg('Error parsing CSV file format.');
      }
    };
    reader.readAsText(file);
  };

  // Only stock and the backorder choice: descriptions, prices and photos stay as they are
  const handleUpdateStockOnly = () => {
    showConfirm(
      'Update stock and backorders',
      `Set the stock and the "continue selling when out of stock" choice of products in this file? Current stock numbers are replaced by the file's, so use a recent export.`,
      async () => {
        try {
          const count = await updateStockFromImport(importedParsedRows);
          if (count === null) return;
          showToast(`Stock and backorders updated for ${count} products.`);
          setIsImportModalOpen(false);
          setImportFile(null);
          setImportedParsedRows([]);
          setImportStatusMsg('');
        } catch (err) {
          showToast(`Error: not every product was updated (${err.code || err.message}).`, 'error', 7000);
        }
      },
      'Update stock'
    );
  };

  // Confirm and Execute Import into AppContext & Firestore
  const handleExecuteImport = async () => {
    if (importedParsedRows.length === 0) return;
    
    const count = importedParsedRows.length;
    if (!await importProducts(importedParsedRows)) return;

    showToast(`Imported ${count} products into your catalog.`);
    setIsImportModalOpen(false);
    setImportFile(null);
    setImportedParsedRows([]);
    setImportStatusMsg('');
  };

  const filteredProducts = useMemo(() => {
    const list = products.filter(p => inTab(PRODUCT_TABS, tab)(p) && (categoryFilter === 'All' || namesById.get(p.id)?.includes(categoryFilter)) && productMatches(p, searchQuery));
    const order = PRODUCT_SORTS[sort][1];
    return order ? [...list].sort(order) : list;
  }, [products, tab, categoryFilter, namesById, searchQuery, sort]);
  const pageProducts = filteredProducts.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const chosenProducts = products.filter(p => chosen.has(p.id));
  const show = (change) => { change(); setPage(0); setChosen(new Set()); };
  const position = filteredProducts.findIndex(p => p.id === selectedProductId);
  const neighbour = (step) => (position >= 0 ? filteredProducts[position + step] : null);

  // Several products at once
  const changeChosen = (title, message, button, changeOf, done) => showConfirm(title, message, async () => {
    if (!await updateProducts(chosenProducts.map(p => ({ ...changeOf(p), id: p.id })))) return;
    setChosen(new Set());
    showToast(done);
  }, button);
  const some = `${chosenProducts.length} ${chosenProducts.length === 1 ? 'product' : 'products'}`;
  const setStatusOfChosen = (next) => changeChosen(next === 'Active' ? 'Show on the website' : 'Hide from the website',
    next === 'Active' ? `Show ${some} on the website? Products without a price stay hidden.` : `Hide ${some} from the website? You can show them again at any time.`,
    next === 'Active' ? 'Show' : 'Hide', () => ({ status: next }), `${some} ${next === 'Active' ? 'shown on' : 'hidden from'} the website.`);
  const moveChosen = (slug) => {
    const collection = collections.find(c => c.slug === slug);
    if (!collection) return;
    changeChosen('Move to a collection', `Make "${collection.name}" the main collection of ${some}?`, 'Move', p => {
      const placed = withCategory({ ...p, category: categoryValue(collection) });
      return { category: placed.category, ...(placed.notInCollections !== p.notInCollections ? { notInCollections: placed.notInCollections } : {}) };
    }, `${some} moved to "${collection.name}".`);
  };
  const movePhoto = (from, to) => setImages(list => {
    const next = [...list];
    next.splice(to, 0, next.splice(from, 1)[0]);
    return next;
  });

  return (
    <div className="animate-fade-in" style={{ padding: '0.5rem 0' }}>
      
      {!(selectedProductId || isAddingNew) ? (
        /* ================= INVENTORY LIST VIEW ================= */
        <>
          <PageHead title="Products" text="Click a product to change it. Tick several to change them together.">
            <button className="btn btn-ghost" onClick={handleDownloadSampleCsv} title="An empty file in the right format"><Download size={14} /> Sample CSV</button>
            <button className="btn btn-outline" onClick={() => handleExportProductsCsv(products)}><Download size={14} /> Export CSV</button>
            <button className="btn btn-outline" onClick={() => setIsImportModalOpen(true)}><Upload size={14} /> Import CSV</button>
            <button className="btn btn-primary" onClick={handleStartAdd}><Plus size={16} /> Add Product</button>
          </PageHead>

          <div className="card admin-list">
            <Tabs tabs={tabCounts(PRODUCT_TABS, products)} value={tab} label="Product lists" onChange={(id) => show(() => setTab(id))} />
            <div className="admin-filters">
              <SearchField value={searchQuery} onChange={(v) => show(() => setSearchQuery(v))} placeholder="Search products by name, brand, SKU or barcode" />
              <select className="form-input" aria-label="Collection" value={categoryFilter} onChange={(e) => show(() => setCategoryFilter(e.target.value))}>
                <option value="All">All collections</option>
                {collections.map(c => <option key={c.slug} value={c.name}>{c.name}</option>)}
              </select>
              <select className="form-input" aria-label="Sort" value={sort} onChange={(e) => show(() => setSort(e.target.value))}>
                {Object.entries(PRODUCT_SORTS).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
              </select>
            </div>
            <BulkBar count={chosenProducts.length} onClear={() => setChosen(new Set())}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setStatusOfChosen('Active')}>Show on website</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setStatusOfChosen('Draft')}>Hide</button>
              <select className="form-input" aria-label="Move selected to a collection" value="" onChange={(e) => moveChosen(e.target.value)}>
                <option value="">Move to collection…</option>
                {collections.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleExportProductsCsv(chosenProducts)}>Export selected</button>
            </BulkBar>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th className="tick"><TickAll ids={pageProducts.map(p => p.id)} chosen={chosen} onChange={setChosen} /></th><th>Product</th><th>Status</th><th>Stock</th><th className="num">Price</th><th>Collection</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {pageProducts.map(p => (
                    <tr key={p.id} className="open" onClick={() => handleStartEdit(p)}>
                      <td className="tick"><Tick id={p.id} name={p.title} chosen={chosen} onChange={setChosen} /></td>
                      <td><div className="admin-product"><ProductPhoto src={p.image} size={44} /><div><button type="button" className="admin-link">{p.title}</button><small>{[p.sku, p.brand].filter(Boolean).join(' · ')}</small></div></div></td>
                      <td><span className={`badge ${(p.status || 'Active') === 'Active' ? 'badge-success' : 'badge-secondary'}`}>{{ Active: 'On website', Draft: 'Hidden', Archived: 'Archived' }[p.status || 'Active'] || p.status}</span></td>
                      <td><span className={`dot ${isSoldOut(p) ? 'bad' : isLowStock(p) ? 'wait' : 'good'}`}>{isSoldOut(p) ? 'Sold out' : `${Number(p.stock) || 0} in stock`}</span>{hasOptions(p) && <small>{p.options.length} sizes{p.options.some(o => o.soldOut) && `, ${p.options.filter(o => o.soldOut).length} sold out`}</small>}{canBackorder(p) && <small>Sells when sold out</small>}</td>
                      <td className="num"><strong>{hasOptions(p) && 'From '}₹{Number(p.price || 0).toLocaleString('en-IN')}</strong>{Number(p.mrp) > Number(p.price) && <small><s>₹{Number(p.mrp).toLocaleString('en-IN')}</s></small>}</td>
                      <td>{namesById.get(p.id)?.join(', ') || 'None'}</td>
                      <td className="admin-actions">
                        <button type="button" onClick={(e) => { e.stopPropagation(); handleStartEdit(p); }} title="Edit details" aria-label={`Edit ${p.title}`}><Edit2 size={15} /></button>
                        <button type="button" className="danger" onClick={(e) => { e.stopPropagation(); showConfirm('Delete product', `Delete "${p.title}"? It disappears from the website and this cannot be undone. To take it off the website for a while, hide it instead.`, () => deleteProduct(p.id), 'Delete'); }} title="Remove listing" aria-label={`Delete ${p.title}`}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  ))}
                  {!pageProducts.length && <tr><td colSpan="7" className="admin-none">No products found here.</td></tr>}
                </tbody>
              </table>
            </div>
            <Pager page={page} total={filteredProducts.length} onPage={(n) => { setPage(n); setChosen(new Set()); }} />
          </div>
        </>
      ) : (
        /* ================= SHOPIFY-STYLE ADD / EDIT PRODUCT WORKSPACE ================= */
        <div className="animate-fade-in" style={{ maxWidth: '1100px', margin: '0 auto' }}>
          
          <div className="admin-editor-bar">
            <button type="button" className="icon" aria-label="Back to products" onClick={() => askFirst(closeEditor)}><ArrowLeft size={18} /></button>
            <h1>{isAddingNew ? 'Add product' : 'Edit product'}</h1>
            {isDirty && <span className="admin-unsaved">Not saved yet</span>}
            <div className="admin-head-actions">
              {position >= 0 && <>
                <button type="button" className="icon" aria-label="Previous product" title="Previous product" disabled={!neighbour(-1)} onClick={() => askFirst(() => handleStartEdit(neighbour(-1)))}><ChevronUp size={18} /></button>
                <button type="button" className="icon" aria-label="Next product" title="Next product" disabled={!neighbour(1)} onClick={() => askFirst(() => handleStartEdit(neighbour(1)))}><ChevronDown size={18} /></button>
              </>}
              {selectedProduct && isPublished(selectedProduct) && <a className="btn btn-outline btn-sm" href={`/products/${encodeURIComponent(productSlug(selectedProduct))}`} target="_blank" rel="noopener noreferrer"><Eye size={14} aria-hidden="true" /> See on website</a>}
              <button className="btn btn-outline btn-sm" onClick={() => askFirst(closeEditor)}>{isDirty ? 'Discard' : 'Close'}</button>
              <button className="btn btn-primary btn-sm" onClick={handleSaveProduct} disabled={saving || (!isDirty && !isAddingNew)}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>

          {/* Editor Grid layout */}
          <div className="admin-form-split editor">
            
            {/* LEFT COLUMN (WIDER CONTENT CARDS) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Photos: the first one is shown in lists */}
              <div className="card">
                <div className="admin-photos">
                  {images.map((url, i) => (
                    <figure key={`${i}-${url.slice(-40)}`} className={i === 0 ? 'main' : ''}>
                      <ProductPhoto src={url} size={96} />
                      {i === 0 && <figcaption>Main</figcaption>}
                      <div>
                        {i > 0 && <button type="button" title="Move left" aria-label={`Move photo ${i + 1} left`} onClick={() => movePhoto(i, i - 1)}><ChevronLeft size={14} /></button>}
                        {i > 0 && <button type="button" title="Make this the main photo" aria-label={`Make photo ${i + 1} the main photo`} onClick={() => movePhoto(i, 0)}><Star size={13} /></button>}
                        <button type="button" title="Remove photo" aria-label={`Remove photo ${i + 1}`} onClick={() => setImages(prev => prev.filter((_, n) => n !== i))}><X size={14} /></button>
                      </div>
                    </figure>
                  ))}
                  <label className="admin-add-photo"><Upload size={20} aria-hidden="true" /> Add photos
                    <input type="file" multiple accept="image/*,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={handleJpgMediaUpload} />
                  </label>
                </div>
                <button type="button" className="link-button" onClick={() => setShowImageModal(true)}>Choose from photos already in the shop</button>
              </div>

              {/* Title & Description Card */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700', marginBottom: '0.5rem' }}>Product Title</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. Electric Hospital Bed (5 Function)" 
                    value={title} 
                    onChange={handleTitleChange} 
                    required 
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700', marginBottom: '0.5rem' }}>Description</label>
                  <DescriptionEditor key={selectedProductId || 'new'} label="Description" value={description} onChange={setDescription} />
                </div>
              </div>

              {/* Specifications & Feature Points Copy-Paste Card */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <label className="form-label" style={{ fontWeight: '700', marginBottom: '0.25rem' }}>
                  Specifications
                </label>
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.75rem' }}>
                  One per line, for example “Weight capacity: 120 kg”. The website filters and the compare table read these lines.
                </p>
                <textarea 
                  className="form-input" 
                  style={{ minHeight: '130px', fontFamily: 'inherit', lineHeight: '1.6' }} 
                  placeholder="• High Clinical Grade Steel Frame&#10;• Weight Capacity: 180 kg&#10;• Electric Backrest & Knee Elevation&#10;• Sterilized & Hospital Ready"
                  value={specificationsText} 
                  onChange={(e) => setSpecificationsText(e.target.value)}
                ></textarea>
              </div>

              {/* Pricing & Offer details card */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '1rem', color: '#1e293b' }}>Pricing & Promotional Offer</h3>
                {options.length > 0 && <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>This product has options, so its prices are set under “Sizes and other options”.</p>}
                
                <div hidden={options.length > 0} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: '700' }}>Selling Price (₹)</label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: '#64748b' }}>₹</span>
                      <input 
                        type="number" 
                        className="form-input" 
                        value={price} 
                        onChange={(e) => setPrice(e.target.value)} 
                        style={{ paddingLeft: '1.5rem' }} 
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: '700' }}>Compare-at MRP (₹)</label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: '#64748b' }}>₹</span>
                      <input 
                        type="number" 
                        className="form-input" 
                        value={mrp} 
                        onChange={(e) => setMrp(e.target.value)} 
                        style={{ paddingLeft: '1.5rem' }} 
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: '700' }}>Discount Offer (%)</label>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="number" 
                        className="form-input" 
                        placeholder="e.g. 20"
                        value={Number(mrp) > 0 && Number(price) > 0 ? Math.max(0, Math.round(((Number(mrp) - Number(price)) / Number(mrp)) * 100)) : ''} 
                        onChange={(e) => {
                          const pct = Number(e.target.value) || 0;
                          const baseMrp = Number(mrp) || Number(price) || 0;
                          if (baseMrp > 0) {
                            const newPrice = Math.round(baseMrp - (baseMrp * pct / 100));
                            setPrice(newPrice);
                          }
                        }} 
                        style={{ paddingRight: '1.75rem' }} 
                      />
                      <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>%</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="productGstRate" style={{ fontWeight: '700' }}>GST rate (%), included in the price</label>
                    <input id="productGstRate" type="number" min="0" max="100" step="0.01" className="form-input" value={gstRate}
                      placeholder={`Store default: ${storeSettings?.taxRate ?? 0}`} onChange={(e) => setGstRate(e.target.value)} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="productHsn" style={{ fontWeight: '700' }}>HSN code</label>
                    <input id="productHsn" type="text" className="form-input" value={hsnCode} placeholder="Printed on GST invoices" onChange={(e) => setHsnCode(e.target.value)} />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Custom Offer Badge / Promotional Tag</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. SPECIAL FESTIVE OFFER - FLAT 25% OFF | FREE DOORSTEP SETUP"
                    value={offerTag} 
                    onChange={(e) => setOfferTag(e.target.value)} 
                  />
                  {Number(mrp) > Number(price) && (
                    <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#16a34a', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span>🔥 Customer Saves ₹{(Number(mrp) - Number(price)).toLocaleString('en-IN')} ({Math.round(((Number(mrp) - Number(price)) / Number(mrp)) * 100)}% OFF)</span>
                    </div>
                  )}
                </div>
              </div>

              <ProductOptions options={options} optionName={optionName} price={price} mrp={mrp} onOptions={setOptions} onName={setOptionName} />
              <BulkPriceEditor tiers={bulk} prices={fullPrices} stock={allowBackorder ? Infinity : stock} onChange={setBulk} />

              {/* Inventory details card */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#1e293b', marginBottom: '1rem' }}>Inventory & Backorder Settings</h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: '700' }}>SKU (Stock Keeping Unit)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={sku} 
                      onChange={(e) => setSku(e.target.value)} 
                      placeholder="e.g. AC9983"
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: '700' }}>Barcode (ISBN / UPC / GTIN)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={barcode} 
                      onChange={(e) => setBarcode(e.target.value)} 
                      placeholder="e.g. 890123456789"
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: '700' }}>Low Stock Alert Limit</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={lowStockThreshold} 
                      onChange={(e) => setLowStockThreshold(e.target.value)} 
                    />
                  </div>
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.75rem', marginBottom: '1.25rem', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#334155' }}>
                      Available Quantity in Stock:
                    </span>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={stock} 
                      onChange={(e) => setStock(e.target.value)} 
                      style={{ width: '100px', padding: '4px 8px', textAlign: 'center', fontWeight: '700' }} 
                    />
                  </div>
                </div>

                {/* Sell when out of stock checkbox option */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', padding: '0.85rem 1rem', border: '1px solid #bfdbfe', borderRadius: '6px', backgroundColor: '#eff6ff' }}>
                  <input 
                    type="checkbox" 
                    id="allowBackorderCheck"
                    checked={allowBackorder} 
                    onChange={(e) => setAllowBackorder(e.target.checked)} 
                    style={{ width: '18px', height: '18px', accentColor: '#2563eb', cursor: 'pointer', marginTop: '2px' }}
                  />
                  <div>
                    <label htmlFor="allowBackorderCheck" style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e3a8a', cursor: 'pointer' }}>
                      Continue selling when out of stock (Allow Backorders)
                    </label>
                    <p style={{ fontSize: '0.75rem', color: '#3b82f6', margin: '2px 0 0' }}>
                      Enables customers to purchase this item even if quantity is 0.
                    </p>
                  </div>
                </div>

              </div>

              {/* Search engine listing card */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '1rem', color: '#1e293b' }}>Search engine listing</h3>
                
                <div style={{ marginBottom: '1.5rem', backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  <div style={{ color: '#5f6368', fontSize: '11px', marginBottom: '2px' }}>
                    https://{storeSettings?.domain || 'health-care-ecommerce.vercel.app'}/products/{seoSlug || 'product-handle'}
                  </div>
                  <h5 style={{ color: '#1a0dab', fontSize: '15px', fontWeight: 'normal', margin: 0 }}>
                    {seoTitle || title || 'Product Title Preview'}
                  </h5>
                  <p style={{ color: '#4d5156', margin: '4px 0 0', fontSize: '12px', lineHeight: '1.4' }}>
                    {seoDesc || (description ? plainText(description).substring(0, 140) : 'Write description to preview SERP search listing details.')}
                  </p>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label className="form-label">Page title</label>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{seoTitle.length} of 70 characters used</span>
                  </div>
                  <input type="text" className="form-input" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} maxLength={70} />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label className="form-label">Meta description</label>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{seoDesc.length} of 320 characters used</span>
                  </div>
                  <textarea 
                    className="form-input" 
                    style={{ minHeight: '70px', fontFamily: 'inherit' }} 
                    value={seoDesc} 
                    onChange={(e) => setSeoDesc(e.target.value)} 
                    maxLength={320}
                    placeholder="Write a concise description for Google search result snippets..."
                  ></textarea>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">URL handle</label>
                  <input type="text" className="form-input" value={seoSlug} onChange={(e) => setSeoSlug(e.target.value.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, ''))} />
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN (SIDEBAR CONTROLS) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Product Status */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <label className="form-label" style={{ fontWeight: '700', marginBottom: '0.5rem' }}>Status</label>
                <select 
                  className="form-input" 
                  value={status} 
                  onChange={(e) => setStatus(e.target.value)}
                  style={{ fontSize: '0.85rem', fontWeight: '600' }}
                >
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>

              {/* Product Organization card */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1e293b', marginBottom: '1rem' }}>Product organization</h4>
                
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Product Type</label>
                  <select 
                    className="form-input" 
                    value={productType} 
                    onChange={(e) => setProductType(e.target.value)}
                    style={{ fontSize: '0.85rem', fontWeight: '600' }}
                  >
                    <option value="None">None</option>
                    <option value="Physical product">Physical product</option>
                    <option value="Hospital Beds">Hospital Beds</option>
                    <option value="Mobility Aids">Mobility Aids</option>
                    <option value="Clinical Monitors">Clinical Monitors</option>
                    <option value="Consumable PPE">Consumable PPE</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Vendor / Brand</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={vendor} 
                    onChange={(e) => { setVendor(e.target.value); setBrand(e.target.value); }} 
                    placeholder="AyuMedCare"
                  />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ margin: 0 }}>Main collection</label>
                    <button 
                      type="button"
                      onClick={async () => {
                        const name = (prompt('Name of the new collection:') || '').trim();
                        if (!name) return;
                        const created = { name, department: null, slug: slugify(name), image: '', description: '', hideOnHome: false, oldSlugs: [] };
                        const problem = collectionProblem(created, collections);
                        if (problem) showToast(`Error: ${problem}`, 'error');
                        else if (await updateLayout({ collectionsList: [...collections, created], collectionsComplete: true })) {
                          setCategory(name);
                          showToast(`"${name}" created. Save the product to put it there.`);
                        }
                      }}
                      style={{ fontSize: '0.72rem', color: '#2563eb', border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: '700' }}
                    >
                      + Create New
                    </button>
                  </div>
                  <select 
                    className="form-input" 
                    value={collections.some(c => categoryValue(c) === category) ? category : ''} 
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ fontSize: '0.85rem' }}
                  >
                    <option value="">Automatic, from the title</option>
                    {collections.map(c => (
                      <option key={c.slug} value={categoryValue(c)}>{c.name}</option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                    Shown on the website in: {collectionNamesOf(withCategory({ ...(isAddingNew ? {} : selectedProduct), title, category })).join(', ') || 'no collection'}
                  </span>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Tags</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={tags} 
                    onChange={(e) => setTags(e.target.value)} 
                    placeholder="comma separated values"
                  />
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* Select Image from Library Modal */}
      {showImageModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div className="card" style={{ maxWidth: '680px', width: '100%', maxHeight: '80vh', overflowY: 'auto', backgroundColor: '#ffffff', padding: '1.5rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '800', margin: 0 }}>Select Image from Existing Library</h3>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Click any thumbnail to add it to product media</span>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowImageModal(false)} style={{ padding: '4px 8px', fontSize: '1rem' }}>✕</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.75rem' }}>
              {Array.from(new Set(products.flatMap(p => p.images || [p.image]))).filter(Boolean).map((imgUrl, i) => {
                const isSelected = images.includes(imgUrl);
                return (
                  <div 
                    key={i}
                    onClick={() => {
                      if (!isSelected) {
                        setImages(prev => [...prev, imgUrl]);
                      } else {
                        setImages(prev => prev.filter(img => img !== imgUrl));
                      }
                    }}
                    style={{
                      height: '110px',
                      border: isSelected ? '2px solid #2563eb' : '1px solid #e2e8f0',
                      borderRadius: '6px',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      padding: '4px',
                      backgroundColor: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      transition: 'all 0.15s'
                    }}
                  >
                    <img src={imgUrl} loading="lazy" alt={`Product asset ${i + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                    {isSelected && (
                      <div style={{ position: 'absolute', top: 3, right: 3, backgroundColor: '#2563eb', color: 'white', borderRadius: '50%', width: '18px', height: '18px', fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        ✓
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ textAlign: 'right', marginTop: '1.5rem' }}>
              <button className="btn btn-primary" onClick={() => setShowImageModal(false)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Products CSV Modal */}
      {isImportModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div className="card" style={{ maxWidth: '620px', width: '100%', backgroundColor: '#ffffff', padding: '1.75rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', margin: 0, color: '#1e293b' }}>Import Products by CSV</h3>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Upload products using the official Shopify CSV export/import format</span>
              </div>
              <button className="btn btn-ghost" onClick={() => setIsImportModalOpen(false)} style={{ padding: '4px 8px', fontSize: '1rem' }}>✕</button>
            </div>

            <div style={{ backgroundColor: '#f8fafc', border: '2px dashed #cbd5e1', borderRadius: '8px', padding: '1.5rem', textAlign: 'center', marginBottom: '1.25rem' }}>
              <FileText size={36} style={{ color: '#64748b', margin: '0 auto 0.5rem' }} />
              <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#334155', marginBottom: '0.25rem' }}>
                {importFile ? importFile.name : 'Select or drag your CSV file here'}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: '1rem' }}>
                Supports standard Shopify CSV column headers (Handle, Title, Body, Vendor, Category, Price, SKU, Barcode, Image Src, Stock).
              </div>

              <input 
                type="file" 
                accept=".csv" 
                onChange={handleSelectCsvFile}
                style={{ display: 'none' }}
                id="csvFileInput"
              />
              <label 
                htmlFor="csvFileInput" 
                className="btn btn-outline" 
                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem' }}
              >
                <Upload size={14} /> Browse CSV File
              </label>
            </div>

            {importStatusMsg && (
              <div style={{ 
                padding: '0.75rem 1rem', 
                borderRadius: '6px', 
                fontSize: '0.78rem', 
                fontWeight: '600', 
                marginBottom: '1.25rem',
                backgroundColor: importedParsedRows.length > 0 ? '#f0fdf4' : '#fff1f2',
                color: importedParsedRows.length > 0 ? '#166534' : '#9f1239',
                border: importedParsedRows.length > 0 ? '1px solid #bbf7d0' : '1px solid #fecdd3',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                {importedParsedRows.length > 0 && <CheckCircle size={16} />}
                {importStatusMsg}
              </div>
            )}

            {importedParsedRows.length > 0 && (
              <div style={{ maxHeight: '160px', overflowY: 'auto', marginBottom: '1.25rem', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                    <tr>
                      <th style={{ padding: '6px 10px' }}>Title</th>
                      <th style={{ padding: '6px 10px' }}>Category</th>
                      <th style={{ padding: '6px 10px' }}>SKU</th>
                      <th style={{ padding: '6px 10px' }}>Price</th>
                      <th style={{ padding: '6px 10px' }}>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importedParsedRows.slice(0, 5).map((p, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 10px', fontWeight: '700' }}>{p.title}</td>
                        <td style={{ padding: '6px 10px' }}>{p.category}</td>
                        <td style={{ padding: '6px 10px' }}>{p.sku}</td>
                        <td style={{ padding: '6px 10px' }}>₹{p.price}</td>
                        <td style={{ padding: '6px 10px' }}>{p.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {importedParsedRows.length > 5 && (
                  <div style={{ padding: '6px 10px', fontSize: '0.7rem', color: '#64748b', textAlign: 'center', backgroundColor: '#fafafa' }}>
                    ... and {importedParsedRows.length - 5} more product(s)
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button 
                className="btn btn-ghost" 
                onClick={handleDownloadSampleCsv} 
                style={{ fontSize: '0.75rem', color: '#2563eb', padding: 0 }}
              >
                Download Sample CSV Template
              </button>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button className="btn btn-outline" onClick={() => setIsImportModalOpen(false)}>Cancel</button>
                <button className="btn btn-outline" onClick={handleUpdateStockOnly} disabled={importedParsedRows.length === 0 || !importHasStock}
                  title={importHasStock ? undefined : 'The file needs Handle, Variant Inventory Qty and Variant Inventory Policy columns'}>
                  Update stock and backorders only
                </button>
                <button 
                  className="btn btn-primary" 
                  onClick={handleExecuteImport}
                  disabled={importedParsedRows.length === 0}
                  style={{ opacity: importedParsedRows.length === 0 ? 0.5 : 1 }}
                >
                  Import {importedParsedRows.length} Product(s)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
