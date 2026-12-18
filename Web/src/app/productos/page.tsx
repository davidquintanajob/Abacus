'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useViewMode } from '../../context/ViewModeContext';
import { useToast } from '../../hooks/useToast';
import { useConfirmDialog } from '../../context/ConfirmDialogContext';
import { useNavigationLoading } from '../../context/NavigationLoadingContext';
import { Header } from '../../components/layout/Header';
import { SidebarNavigation } from '../../components/layout/SidebarNavigation';
import { Toast } from '../../components/common/Toast';
import { getProductos, deleteProducto, getProductoByCodigo, getProductosEnAlerta } from '../../services/productoService';
import { getTiendas } from '../../services/tiendaService';
import { useResponsive } from '../../hooks/useResponsive';
import * as XLSX from 'xlsx';
import { 
  Search, 
  RefreshCw, 
  ChevronDown, 
  ChevronUp, 
  Plus, 
  Edit, 
  Trash2, 
  ChevronLeft, 
  ChevronRight,
  Grid,
  List,
  AlertCircle,
  Download,
  X,
  Box,
  QrCode,
  FileText,
  Barcode
} from 'lucide-react';

export default function ProductosPage() {
  const router = useRouter();
  const { colors, isDark, toggleTheme } = useTheme();
  const { token, user, productoAccessLevels } = useAuth();
  const { viewMode, toggleViewMode } = useViewMode();
  const { toast, showToast, hideToast } = useToast();
  const { showConfirmDialog, hideConfirmDialog } = useConfirmDialog();
  const { setLoading: setNavigating } = useNavigationLoading();
  const { isMobile, isTablet, isDesktop } = useResponsive();
  const sidebarNavRef = useRef<any>(null);

  // Log when productoAccessLevels changes
  useEffect(() => {
    console.log('[ProductosPage] productoAccessLevels from AuthContext:', productoAccessLevels);
  }, [productoAccessLevels]);

  // Reset navigation loading state when page loads
  useEffect(() => {
    setNavigating(false);
  }, [setNavigating]);

  const handleMenuPress = () => {
    if (sidebarNavRef.current) {
      sidebarNavRef.current.openSidebar();
    }
  };

  const [isLoading, setIsLoading] = useState(true);
  const [productos, setProductos] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ currentPage: 1, limit: 10, totalPages: 1, totalItems: 0 });
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState({ nombre: '', codigo: '', categoria: '', esvendible: '', id_tienda: '', cantidad_min: '0.01', cantidad_max: '' });
  const [showTiendaDropdown, setShowTiendaDropdown] = useState(false);
  const [tiendaSearchText, setTiendaSearchText] = useState('');
  const [isLoadingTiendas, setIsLoadingTiendas] = useState(false);
  const [hasLoadedAllTiendas, setHasLoadedAllTiendas] = useState(false);
  const [showTiendaInfoModal, setShowTiendaInfoModal] = useState(false);
  const [showInventoryOptionsModal, setShowInventoryOptionsModal] = useState(false);
  const [showCodesOptionsModal, setShowCodesOptionsModal] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [isInitialized, setIsInitialized] = useState(false);
  const [userTiendaReady, setUserTiendaReady] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showFieldSelectionModal, setShowFieldSelectionModal] = useState(false);
  const [exportType, setExportType] = useState<'inventory_excel' | 'inventory_pdf' | 'qr' | 'barcode' | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const scannerBufferRef = useRef('');
  const scannerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [selectedFields, setSelectedFields] = useState({
    nombre: true,
    codigo_qr_barra: false,
    codigo: false,
    categoria: false,
    precio_cup: false,
    costo_cup: false,
    precio_usd: false,
    costo_usd: false,
    nota: false,
    cantidad: false,
    sufijo: false
  });
  const [tiendas, setTiendas] = useState<any[]>([]);

  const isDarkMode = typeof isDark === 'boolean' ? isDark : isDark === 'true';
  const isAdmin = user?.rol === 'Administrador';
  const canEdit = isAdmin;
  const permissions = user?.permissions || {};

  const [canViewAllStores, setCanViewAllStores] = useState(isAdmin);

  // Recalculate canViewAllStores when user or productoAccessLevels changes
  useEffect(() => {
    const role = user?.rol?.toLowerCase();
    const newCanViewAllStores = isAdmin ||
      (role === 'dependiente' && productoAccessLevels?.dependiente === 'all_stores') ||
      (role === 'almacenero' && productoAccessLevels?.almacenero === 'all_stores') ||
      (role === 'económico' && productoAccessLevels?.economico === 'all_stores');

    console.log('[ProductosPage] Recalculating canViewAllStores:', {
      userRole: user?.rol,
      roleLower: role,
      productoAccessLevels,
      dependienteLevel: productoAccessLevels?.dependiente,
      almaceneroLevel: productoAccessLevels?.almacenero,
      economicoLevel: productoAccessLevels?.economico,
      newCanViewAllStores,
      isAdmin,
      checks: {
        isAdminCheck: isAdmin,
        dependienteCheck: role === 'dependiente' && productoAccessLevels?.dependiente === 'all_stores',
        almaceneroCheck: role === 'almacenero' && productoAccessLevels?.almacenero === 'all_stores',
        economicoCheck: role === 'económico' && productoAccessLevels?.economico === 'all_stores'
      }
    });

    setCanViewAllStores(newCanViewAllStores);
    // Force re-fetch tiendas when permissions change (reset flag only)
    setHasLoadedAllTiendas(false);
  }, [user?.rol, productoAccessLevels, isAdmin]);

  useEffect(() => {
    // Use API URL from environment or config service
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
    setApiBaseUrl(apiUrl.replace('/api', ''));
  }, []);

  // Initialize user's store from session data immediately
  useEffect(() => {
    if (user?.id_tienda) {
      const userTienda = {
        id_tienda: user.id_tienda,
        nombre: user.tienda?.nombre || `Tienda ${user.id_tienda}`
      };
      setTiendas([userTienda]);
      setFilters(prev => ({ ...prev, id_tienda: user.id_tienda.toString() }));
      setUserTiendaReady(true);
      setIsInitialized(true);
    }
  }, [user?.id_tienda]);

  // Single API call when all data is ready
  useEffect(() => {
    if (userTiendaReady) {
      fetchProductos();
    }
  }, [userTiendaReady]);

  // Fetch on pagination changes after initial load
  useEffect(() => {
    if (isInitialized) {
      fetchProductos();
    }
  }, [pagination.currentPage]);

  // Show toast for products in stock alert
  useEffect(() => {
    const fetchStockAlerts = async () => {
      try {
        if (!canViewAllStores && !user?.id_tienda) return;
        
        // Pass id_tienda only if user cannot view all stores
        const productosEnAlerta = await getProductosEnAlerta(canViewAllStores ? undefined : user?.id_tienda);
        
        if (productosEnAlerta && productosEnAlerta.length > 0) {
          const nombresProductos = productosEnAlerta.map((p: any) => p.nombre || 'Producto desconocido');
          const message = `Productos en alerta de stock: ${nombresProductos.join(', ')}`;
          
          showToast({
            type: 'warning',
            message,
            duration: 6000
          });
        }
      } catch (error: any) {
        // Silently fail on alert check - don't show error to user
        // Only log if it's not a network error (which can happen intermittently)
        if (error.message !== 'Network Error') {
          console.error('Error fetching stock alerts:', error);
        }
      }
    };

    if (isInitialized) {
      fetchStockAlerts();
    }
  }, [isInitialized, canViewAllStores, user?.id_tienda]);

  // Global scanner detection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only detect if it's a number or Enter key
      if (!/^[0-9]$/.test(e.key) && e.key !== 'Enter') return;

      // Clear previous timeout
      if (scannerTimeoutRef.current) {
        clearTimeout(scannerTimeoutRef.current);
      }

      // If Enter key is pressed and we have buffer content, process it
      if (e.key === 'Enter' && scannerBufferRef.current) {
        e.preventDefault();
        const newFilters = {
          nombre: '',
          codigo: scannerBufferRef.current,
          categoria: '',
          esvendible: '',
          id_tienda: (!canViewAllStores && user?.id_tienda) ? user.id_tienda.toString() : '',
          cantidad_min: '0.01',
          cantidad_max: ''
        };
        setFilters(newFilters);
        scannerBufferRef.current = '';
        handleSearch(newFilters);
        return;
      }

      // Add character to buffer
      scannerBufferRef.current += e.key;

      // Set timeout to clear buffer if no more characters come within 100ms
      const timeout = setTimeout(() => {
        // If buffer has enough characters (typical barcode length is 8-13), process it
        if (scannerBufferRef.current.length >= 8) {
          const newFilters = {
            nombre: '',
            codigo: scannerBufferRef.current,
            categoria: '',
            esvendible: '',
            id_tienda: (!canViewAllStores && user?.id_tienda) ? user.id_tienda.toString() : '',
            cantidad_min: '0.01',
            cantidad_max: ''
          };
          setFilters(newFilters);
          scannerBufferRef.current = '';
          handleSearch(newFilters);
        } else {
          // Clear buffer if it's too short (likely manual typing)
          scannerBufferRef.current = '';
        }
      }, 100);

      scannerTimeoutRef.current = timeout;
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (scannerTimeoutRef.current) {
        clearTimeout(scannerTimeoutRef.current);
      }
    };
  }, []);

  const fetchTiendas = async () => {
    try {
      setIsLoadingTiendas(true);
      let allTiendas = [];

      // Always fetch all tiendas from API
      const data = await getTiendas({}, 1, 1000);
      allTiendas = data.data || [];

      console.log('[ProductosPage] fetchTiendas - Before filter:', {
        allTiendasCount: allTiendas.length,
        userIdTienda: user?.id_tienda,
        canViewAllStores
      });

      // If user has a tienda, filter based on canViewAllStores
      if (user?.id_tienda) {
        if (canViewAllStores) {
          // Show all stores in dropdown
          console.log('[ProductosPage] fetchTiendas - Showing all stores');
          setTiendas(allTiendas);
        } else {
          // Show only user's store
          const userTienda = allTiendas.find((t: any) => t.id_tienda === user.id_tienda);
          console.log('[ProductosPage] fetchTiendas - Showing only user store:', userTienda);
          setTiendas(userTienda ? [userTienda] : []);
        }
      } else {
        // No user tienda, show all
        console.log('[ProductosPage] fetchTiendas - No user tienda, showing all');
        setTiendas(allTiendas);
      }

      setHasLoadedAllTiendas(true);
    } catch (err) {
      console.error('Error fetching tiendas:', err);
    } finally {
      setIsLoadingTiendas(false);
    }
  };

  const fetchProductos = async (overrideIdTienda = null, overrideFilters: any = null) => {
    try {
      setIsLoading(true);
      setError(null);

      const apiFilters = overrideFilters ? { ...overrideFilters } : { ...filters };
      if (overrideIdTienda !== null) {
        apiFilters.id_tienda = overrideIdTienda;
      }

      // Check if we're only filtering by codigo (exact match needed for barcode scanner)
      // Also allow id_tienda if user has store restrictions
      const userTiendaId = (!canViewAllStores && user?.id_tienda) ? user.id_tienda.toString() : '';
      const isOnlyCodigoFilter = 
        apiFilters.codigo && 
        !apiFilters.nombre && 
        !apiFilters.categoria && 
        apiFilters.esvendible === '' &&
        (apiFilters.id_tienda === '' || apiFilters.id_tienda === userTiendaId) &&
        apiFilters.cantidad_min === '0.01' &&
        !apiFilters.cantidad_max;

      let productos;
      let paginationData;

      if (isOnlyCodigoFilter) {
        // Use exact match for barcode scanning
        try {
          const producto = await getProductoByCodigo(apiFilters.codigo);
          productos = [producto];
          paginationData = {
            currentPage: 1,
            totalPages: 1,
            totalItems: 1,
            limit: 10
          };
        } catch (err) {
          // Product not found, return empty list
          productos = [];
          paginationData = {
            currentPage: 1,
            totalPages: 1,
            totalItems: 0,
            limit: 10
          };
        }
      } else {
        // Use regular filter for other cases
        const data = await getProductos(apiFilters, pagination.currentPage, pagination.limit);
        productos = data.data || [];
        paginationData = data.pagination || pagination;
      }

      // Apply store visibility permissions
      if (!canViewAllStores && user?.id_tienda) {
        productos = productos.filter((p: any) => {
          return p.tiendas_servicio?.some((ts: any) => ts.id_tienda === user.id_tienda);
        });
      }

      setProductos(productos);
      setPagination(paginationData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  };

  const handleSearch = (overrideFilters: any = null) => {
    setPagination(prev => ({ ...prev, currentPage: 1 }));
    setIsSearching(true);
    fetchProductos(null, overrideFilters);
  };

  const handleClearFilters = () => {
    const clearedFilters = { 
      nombre: '', 
      codigo: '', 
      categoria: '', 
      esvendible: '', 
      id_tienda: (!canViewAllStores && user?.id_tienda) ? user.id_tienda.toString() : '',
      cantidad_min: '0.01', 
      cantidad_max: '' 
    };
    setFilters(clearedFilters);
    setPagination(prev => ({ ...prev, currentPage: 1 }));
    setIsSearching(true);
    
    const overrideIdTienda = (!canViewAllStores && user?.id_tienda) ? user.id_tienda.toString() : null;
    fetchProductos(overrideIdTienda);
  };

  const handleDelete = (producto: any) => {
    showConfirmDialog({
      title: 'Eliminar Producto',
      message: `¿Estás seguro de que quieres eliminar el producto "${producto.nombre}"?`,
      onConfirm: () => {
        hideConfirmDialog();
        deleteProducto(producto.id_servicio)
          .then(() => {
            showToast({ type: 'success', message: 'Producto eliminado correctamente' });
            fetchProductos();
          })
          .catch((err: any) => {
            showToast({ type: 'error', message: err.message, code: err.code });
          });
      },
      type: 'danger'
    });
  };

  const handleProductoPress = (producto: any) => {
    const mode = canEdit ? 'edit' : 'view';
    router.push(`/productos/form?id=${producto.id_servicio}&mode=${mode}`);
  };

  const handleEdit = (producto: any, e: React.MouseEvent) => {
    e.stopPropagation();
    router.push(`/productos/form?id=${producto.id_servicio}&mode=edit`);
  };

  const handleAdd = () => {
    router.push('/productos/form?mode=add');
  };

  const handleNextPage = () => {
    if (pagination.currentPage < pagination.totalPages) {
      setPagination(prev => ({ ...prev, currentPage: prev.currentPage + 1 }));
    }
  };

  const handlePrevPage = () => {
    if (pagination.currentPage > 1) {
      setPagination(prev => ({ ...prev, currentPage: prev.currentPage - 1 }));
    }
  };

  const handleNotificationsPress = () => {
    // Notificaciones
  };

  const handleProfilePress = () => {
    router.push('/profile');
  };

  const sanitizeFileName = (fileName: string) => {
    return fileName
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_');
  };

  const handleExportToExcel = async () => {
    try {
      setIsExporting(true);
      
      // Build export filters - only remove empty filters
      const exportFilters: any = { ...filters };
      if (exportFilters.cantidad_min === '' || exportFilters.cantidad_min === undefined) {
        delete exportFilters.cantidad_min;
      }
      if (exportFilters.cantidad_max === '' || exportFilters.cantidad_max === undefined) {
        delete exportFilters.cantidad_max;
      }
      
      // Add cantidad_min=0 only if no cantidad filters and no tienda filter
      // This is needed because backend only includes tiendas_servicio when cantidad filters are present
      // BUT if there's a tienda filter, we don't need to add cantidad_min since the tienda filter
      // should already trigger tiendas_servicio inclusion
      if (!exportFilters.cantidad_min && !exportFilters.cantidad_max && !exportFilters.id_tienda) {
        exportFilters.cantidad_min = '0';
      }
      
      // Get all products for export (ignore pagination)
      const data = await getProductos(exportFilters, 1, 10000);
      let allProductos = data.data || [];

      // Apply store filter if needed (same as APK)
      // This filter is applied if user cannot view all stores, regardless of explicit store filter
      if (!canViewAllStores && user?.id_tienda) {
        allProductos = allProductos.filter((p: any) => {
          return p.tiendas_servicio?.some((ts: any) => ts.id_tienda === user.id_tienda);
        });
      }

      if (allProductos.length === 0) {
        showToast({ type: 'warning', message: 'No hay productos para exportar' });
        return;
      }

      const excelData = allProductos.map((producto: any) => {
        const row: any = {};
        if (selectedFields.nombre) row['Nombre'] = producto.nombre || '';
        if (selectedFields.categoria) row['Categoría'] = producto.categoria || '';
        if (selectedFields.sufijo) row['Sufijo'] = producto.producto?.sufijo || producto.sufijo || '';
        if (selectedFields.codigo) row['Códigos'] = producto.codigos?.map((c: any) => c.codigo_barras_ean).join('; ') || '';
        if (selectedFields.precio_cup) row['Precio CUP'] = parseFloat(getProductPrice(producto)).toFixed(2);
        if (selectedFields.precio_usd) row['Precio USD'] = parseFloat(getProductPriceUSD(producto)).toFixed(2);
        if (selectedFields.costo_cup) row['Costo CUP'] = parseFloat(getProductCost(producto)).toFixed(2);
        if (selectedFields.costo_usd) row['Costo USD'] = parseFloat(getProductCostUSD(producto)).toFixed(2);
        if (selectedFields.nota) row['Nota'] = producto.nota || '';
        return row;
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(excelData);
      XLSX.utils.book_append_sheet(wb, ws, 'Inventario');

      // Get all unique store names from visible tiendas
      // If there's a store filter active, only show that store
      // Otherwise, show all stores the user has access to
      let visibleTiendas = tiendas;
      if (filters.id_tienda) {
        // Store filter is active - only show the filtered store
        // Convert to number for comparison since tienda IDs might be numbers
        const filterTiendaId = parseInt(filters.id_tienda);
        visibleTiendas = tiendas.filter((t: any) => t.id_tienda === filterTiendaId);
      } else if (!canViewAllStores && user?.id_tienda) {
        // User can only see their own store (no explicit filter)
        visibleTiendas = tiendas.filter((t: any) => t.id_tienda === user.id_tienda);
      }

      // Create quantity breakdown sheet if cantidad is selected
      if (selectedFields.cantidad) {
        // Create header for breakdown sheet
        const breakdownData: any[] = [];
        const header: any = { 'Producto': '' };
        visibleTiendas.forEach((tienda: any) => {
          header[tienda.nombre] = '';
        });
        header['Total'] = '';
        breakdownData.push(header);

        // Create rows for breakdown sheet
        allProductos.forEach((producto: any) => {
          const row: any = { 'Producto': producto.nombre };
          let totalQuantity = 0;
          
          visibleTiendas.forEach((tienda: any) => {
            const tiendaServicio = producto.tiendas_servicio?.find((ts: any) => ts.id_tienda === tienda.id_tienda);
            const cantidad = tiendaServicio?.cantidad || 0;
            totalQuantity += parseFloat(cantidad) || 0;
            row[tienda.nombre] = parseFloat(cantidad).toString();
          });
          
          row['Total'] = String(parseFloat(totalQuantity).toFixed(2));
          breakdownData.push(row);
        });

        // Create breakdown worksheet
        const breakdownWs = XLSX.utils.json_to_sheet(breakdownData);
        XLSX.utils.book_append_sheet(wb, breakdownWs, 'Desglose Cantidad');
      }

      // Create codes breakdown sheet if codigo or nota is selected
      if (selectedFields.codigo || selectedFields.nota) {
        // Create header for codes breakdown sheet
        const codesData: any[] = [];
        const codesHeader: any = { 'Producto': '' };
        if (selectedFields.codigo) codesHeader['Código'] = '';
        if (selectedFields.nota) codesHeader['Nota'] = '';
        codesData.push(codesHeader);

        // Create rows for codes breakdown sheet
        allProductos.forEach((producto: any) => {
          const codigos = producto.codigos || [];
          if (codigos.length === 0) {
            // Add a row for products without codes
            const row: any = { 'Producto': producto.nombre };
            if (selectedFields.codigo) row['Código'] = 'N/A';
            if (selectedFields.nota) row['Nota'] = 'N/A';
            codesData.push(row);
          } else {
            // Add rows for each code
            codigos.forEach((codigo: any, index: number) => {
              const row: any = {};
              // Only show product name on first row
              if (index === 0) {
                row['Producto'] = producto.nombre;
              }
              if (selectedFields.codigo) row['Código'] = codigo.codigo_barras_ean || 'N/A';
              if (selectedFields.nota) row['Nota'] = codigo.nota || 'N/A';
              codesData.push(row);
            });
          }
        });

        // Create codes breakdown worksheet
        const codesWs = XLSX.utils.json_to_sheet(codesData);
        XLSX.utils.book_append_sheet(wb, codesWs, 'Desglose de Códigos');
      }

      // Check if there are different prices across stores
      const hasDifferentPrices = allProductos.some((producto: any) => {
        const tiendasServicio = producto.tiendas_servicio || [];
        if (tiendasServicio.length < 2) return false;
        
        const firstPrice = tiendasServicio[0]?.precio_cup;
        const firstCost = tiendasServicio[0]?.costo_cup;
        
        return tiendasServicio.some((ts: any) => 
          ts.precio_cup !== firstPrice || ts.costo_cup !== firstCost
        );
      });

      // Create prices breakdown sheet if prices are different across stores AND no store filter is active
      if (hasDifferentPrices && !filters.id_tienda && (selectedFields.precio_cup || selectedFields.costo_cup || selectedFields.precio_usd || selectedFields.costo_usd)) {
        // Create header for prices breakdown sheet
        const pricesData: any[] = [];
        const pricesHeader: any = { 'Producto': '' };
        visibleTiendas.forEach((tienda: any) => {
          if (selectedFields.precio_cup) pricesHeader[`${tienda.nombre} - Precio CUP`] = '';
          if (selectedFields.costo_cup) pricesHeader[`${tienda.nombre} - Costo CUP`] = '';
          if (selectedFields.precio_usd) pricesHeader[`${tienda.nombre} - Precio USD`] = '';
          if (selectedFields.costo_usd) pricesHeader[`${tienda.nombre} - Costo USD`] = '';
        });
        pricesData.push(pricesHeader);

        // Create rows for prices breakdown sheet
        allProductos.forEach((producto: any) => {
          const row: any = { 'Producto': producto.nombre };
          
          visibleTiendas.forEach((tienda: any) => {
            const tiendaServicio = producto.tiendas_servicio?.find((ts: any) => ts.id_tienda === tienda.id_tienda);
            if (selectedFields.precio_cup) row[`${tienda.nombre} - Precio CUP`] = tiendaServicio?.precio_cup || 'N/A';
            if (selectedFields.costo_cup) row[`${tienda.nombre} - Costo CUP`] = tiendaServicio?.costo_cup || 'N/A';
            if (selectedFields.precio_usd) row[`${tienda.nombre} - Precio USD`] = tiendaServicio?.precio_usd || 'N/A';
            if (selectedFields.costo_usd) row[`${tienda.nombre} - Costo USD`] = tiendaServicio?.costo_usd || 'N/A';
          });
          
          pricesData.push(row);
        });

        // Create prices breakdown worksheet
        const pricesWs = XLSX.utils.json_to_sheet(pricesData);
        XLSX.utils.book_append_sheet(wb, pricesWs, 'Desglose de Precios y Costos');
      }

      const date = new Date();
      const formattedDate = `${date.getDate().toString().padStart(2, '0')}_${(date.getMonth() + 1).toString().padStart(2, '0')}_${date.getFullYear()}`;
      const fileName = sanitizeFileName(`Inventario_de_productos_${formattedDate}.xlsx`);
      
      XLSX.writeFile(wb, fileName);
      showToast({ type: 'success', message: 'Archivo Excel descargado correctamente' });
    } catch (err: any) {
      showToast({ type: 'error', message: 'Error al exportar: ' + err.message });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportClick = () => {
    setShowExportModal(true);
  };

  const handleExportTypeSelect = (type: 'inventory_excel' | 'inventory_pdf' | 'qr' | 'barcode') => {
    setExportType(type);
    setShowExportModal(false);
    setShowFieldSelectionModal(true);
  };

  const handleExportToPDF = async () => {
    try {
      setIsExporting(true);
      
      // Build export filters - only remove empty filters
      const exportFilters: any = { ...filters };
      if (exportFilters.cantidad_min === '' || exportFilters.cantidad_min === undefined) {
        delete exportFilters.cantidad_min;
      }
      if (exportFilters.cantidad_max === '' || exportFilters.cantidad_max === undefined) {
        delete exportFilters.cantidad_max;
      }
      
      // Add cantidad_min=0 only if no cantidad filters and no tienda filter
      if (!exportFilters.cantidad_min && !exportFilters.cantidad_max && !exportFilters.id_tienda) {
        exportFilters.cantidad_min = '0';
      }
      
      // Fetch all products for export
      const allData = await getProductos(exportFilters, 1, 10000);
      const allProductos = allData.data || [];
      
      if (allProductos.length === 0) {
        showToast({ type: 'warning', message: 'No hay productos para exportar' });
        return;
      }

      // Check if prices differ across stores
      const hasDifferentPrices = hasDifferentPricesAcrossStores(allProductos);

      // Build table header (main table - like APK)
      let tableHeader = '<tr style="background-color: #002440;">';
      if (selectedFields.nombre) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Nombre</th>';
      if (selectedFields.categoria) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Categoría</th>';
      if (!hasDifferentPrices || filters.id_tienda) {
        if (selectedFields.precio_cup) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Precio (CUP)</th>';
        if (selectedFields.costo_cup) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Costo (CUP)</th>';
        if (selectedFields.precio_usd) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Precio (USD)</th>';
        if (selectedFields.costo_usd) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Costo (USD)</th>';
      }
      if (selectedFields.sufijo) tableHeader += '<th style="border: 1px solid #ddd; padding: 8px; color: white;">Sufijo</th>';
      tableHeader += '</tr>';

      // Table rows (main table)
      let tableRows = '';
      allProductos.forEach((producto: any) => {
        tableRows += '<tr>';
        if (selectedFields.nombre) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${producto.nombre}</td>`;
        if (selectedFields.categoria) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${producto.categoria || 'N/A'}</td>`;
        if (!hasDifferentPrices || filters.id_tienda) {
          if (selectedFields.precio_cup) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${parseFloat(getProductPrice(producto)).toFixed(2)}</td>`;
          if (selectedFields.costo_cup) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${parseFloat(getProductCost(producto)).toFixed(2)}</td>`;
          if (selectedFields.precio_usd) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${parseFloat(getProductPriceUSD(producto)).toFixed(2)}</td>`;
          if (selectedFields.costo_usd) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${parseFloat(getProductCostUSD(producto)).toFixed(2)}</td>`;
        }
        if (selectedFields.sufijo) tableRows += `<td style="border: 1px solid #ddd; padding: 8px;">${producto.producto?.sufijo || producto.sufijo || 'N/A'}</td>`;
        tableRows += '</tr>';
      });

      // Generate quantity breakdown table if cantidad is selected
      let quantityBreakdownSection = '';
      if (selectedFields.cantidad) {
        // Get all unique store names from visible tiendas
        // If there's a store filter active, only show that store
        // Otherwise, show all stores the user has access to
        let visibleTiendas = tiendas;
        if (filters.id_tienda) {
          // Store filter is active - only show the filtered store
          // Convert to number for comparison since tienda IDs might be numbers
          const filterTiendaId = parseInt(filters.id_tienda);
          visibleTiendas = tiendas.filter((t: any) => t.id_tienda === filterTiendaId);
        } else if (!canViewAllStores && user?.id_tienda) {
          // User can only see their own store
          visibleTiendas = tiendas.filter((t: any) => t.id_tienda === user.id_tienda);
        }

        let breakdownHeader = '<tr style="background-color: #f0f0f0;">';
        breakdownHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Producto</th>';
        visibleTiendas.forEach(tienda => {
          breakdownHeader += `<th style="border: 1px solid #ddd; padding: 8px;">${tienda.nombre}</th>`;
        });
        breakdownHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Total</th>';
        breakdownHeader += '</tr>';

        let breakdownRows = '';
        allProductos.forEach((producto: any) => {
          breakdownRows += '<tr>';
          breakdownRows += `<td style="border: 1px solid #ddd; padding: 8px;">${producto.nombre}</td>`;
          
          let totalQuantity = 0;
          visibleTiendas.forEach(tienda => {
            const tiendaServicio = producto.tiendas_servicio?.find((ts: any) => ts.id_tienda === tienda.id_tienda);
            const cantidad = tiendaServicio?.cantidad || 0;
            totalQuantity += parseFloat(cantidad) || 0;
            breakdownRows += `<td style="border: 1px solid #ddd; padding: 8px;">${parseFloat(cantidad).toFixed(2)}</td>`;
          });
          
          breakdownRows += `<td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">${String(parseFloat(totalQuantity).toFixed(2))}</td>`;
          breakdownRows += '</tr>';
        });

        quantityBreakdownSection = `
          <h2 style="color: #002440; margin-top: 40px; margin-bottom: 10px;">Desglose Cantidad</h2>
          <table>
            ${breakdownHeader}
            ${breakdownRows}
          </table>
        `;
      }

      // Generate codes breakdown table if codigo or nota is selected
      let codesBreakdownSection = '';
      if (selectedFields.codigo || selectedFields.nota) {
        let codesHeader = '<tr style="background-color: #f0f0f0;">';
        codesHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Producto</th>';
        if (selectedFields.codigo) codesHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Código</th>';
        if (selectedFields.nota) codesHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Nota</th>';
        codesHeader += '</tr>';

        let codesRows = '';
        allProductos.forEach((producto: any) => {
          const codigos = producto.codigos || [];
          if (codigos.length === 0) {
            codesRows += '<tr>';
            codesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${producto.nombre}</td>`;
            if (selectedFields.codigo) codesRows += `<td style="border: 1px solid #ddd; padding: 8px;">N/A</td>`;
            if (selectedFields.nota) codesRows += `<td style="border: 1px solid #ddd; padding: 8px;">N/A</td>`;
            codesRows += '</tr>';
          } else {
            codigos.forEach((codigo: any, index: number) => {
              codesRows += '<tr>';
              if (index === 0) {
                codesRows += `<td style="border: 1px solid #ddd; padding: 8px;" rowspan="${codigos.length}">${producto.nombre}</td>`;
              }
              if (selectedFields.codigo) codesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${codigo.codigo_barras_ean || 'N/A'}</td>`;
              if (selectedFields.nota) codesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${codigo.nota || 'N/A'}</td>`;
              codesRows += '</tr>';
            });
          }
        });

        codesBreakdownSection = `
          <h2 style="color: #002440; margin-top: 40px; margin-bottom: 10px;">Desglose de Códigos</h2>
          <table>
            ${codesHeader}
            ${codesRows}
          </table>
        `;
      }

      // Generate prices breakdown table if prices are different across stores AND no store filter is active
      let pricesBreakdownSection = '';
      if (hasDifferentPrices && !filters.id_tienda && (selectedFields.precio_cup || selectedFields.costo_cup || selectedFields.precio_usd || selectedFields.costo_usd)) {
        let visibleTiendas = tiendas;
        if (!canViewAllStores && user?.id_tienda) {
          visibleTiendas = tiendas.filter(t => t.id_tienda === user.id_tienda);
        }

        let pricesHeader = '<tr style="background-color: #f0f0f0;">';
        pricesHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Producto</th>';
        visibleTiendas.forEach(tienda => {
          if (selectedFields.precio_cup || selectedFields.costo_cup || selectedFields.precio_usd || selectedFields.costo_usd) {
            pricesHeader += `<th style="border: 1px solid #ddd; padding: 8px; text-align: center;" colspan="4">${tienda.nombre}</th>`;
          }
        });
        pricesHeader += '</tr>';

        let pricesSubHeader = '<tr style="background-color: #f0f0f0;">';
        pricesSubHeader += '<th style="border: 1px solid #ddd; padding: 8px;"></th>';
        visibleTiendas.forEach(() => {
          if (selectedFields.precio_cup) pricesSubHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Precio CUP</th>';
          if (selectedFields.costo_cup) pricesSubHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Costo CUP</th>';
          if (selectedFields.precio_usd) pricesSubHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Precio USD</th>';
          if (selectedFields.costo_usd) pricesSubHeader += '<th style="border: 1px solid #ddd; padding: 8px;">Costo USD</th>';
        });
        pricesSubHeader += '</tr>';

        let pricesRows = '';
        allProductos.forEach((producto: any) => {
          pricesRows += '<tr>';
          pricesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${producto.nombre}</td>`;
          
          visibleTiendas.forEach(tienda => {
            const tiendaServicio = producto.tiendas_servicio?.find((ts: any) => ts.id_tienda === tienda.id_tienda);
            if (selectedFields.precio_cup) pricesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${tiendaServicio?.precio_cup || 'N/A'}</td>`;
            if (selectedFields.costo_cup) pricesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${tiendaServicio?.costo_cup || 'N/A'}</td>`;
            if (selectedFields.precio_usd) pricesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${tiendaServicio?.precio_usd || 'N/A'}</td>`;
            if (selectedFields.costo_usd) pricesRows += `<td style="border: 1px solid #ddd; padding: 8px;">${tiendaServicio?.costo_usd || 'N/A'}</td>`;
          });
          
          pricesRows += '</tr>';
        });

        pricesBreakdownSection = `
          <div style="page-break-before: always;"></div>
          <h2 style="color: #002440; margin-top: 40px; margin-bottom: 10px;">Desglose de Precios y Costos</h2>
          <table>
            ${pricesHeader}
            ${pricesSubHeader}
            ${pricesRows}
          </table>
        `;
      }

      const htmlContent = `
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              h1 { text-align: center; color: #002440; margin-bottom: 10px; }
              h2 { text-align: center; color: #002440; margin-bottom: 10px; }
              p { text-align: center; color: #0b1c30; margin-bottom: 20px; }
              table { border-collapse: collapse; width: 100%; margin-top: 20px; }
              th { background-color: #002440; color: #ffffff; border: 1px solid #002440; padding: 12px 8px; text-align: left; font-weight: bold; }
              td { border: 1px solid #d3e4fe; padding: 8px; text-align: left; color: #0b1c30; }
              tr:nth-child(even) { background-color: #f8f9ff; }
              tr:nth-child(odd) { background-color: #ffffff; }
            </style>
          </head>
          <body>
            <h1>Inventario de Productos</h1>
            <p>Fecha: ${new Date().toLocaleDateString()}</p>
            <table>
              ${tableHeader}
              ${tableRows}
            </table>
            ${quantityBreakdownSection}
            ${codesBreakdownSection}
            ${pricesBreakdownSection}
          </body>
        </html>
      `;

      // Use html2pdf.js to generate PDF
      const html2pdf = (await import('html2pdf.js')).default;
      const element = document.createElement('div');
      element.innerHTML = htmlContent;
      document.body.appendChild(element);
      
      const opt = {
        margin: 10,
        filename: `inventario_${new Date().toISOString().split('T')[0]}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      
      await html2pdf().set(opt).from(element).save();
      document.body.removeChild(element);

      showToast({ type: 'success', message: 'PDF exportado correctamente' });
    } catch (err: any) {
      showToast({ type: 'error', message: 'Error al exportar PDF: ' + err.message });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportToQR = async () => {
    try {
      setIsExporting(true);
      
      // Fetch all products for export
      const allData = await getProductos(filters, 1, 10000);
      const allProductos = allData.data || [];
      
      if (allProductos.length === 0) {
        showToast({ type: 'warning', message: 'No hay productos para exportar' });
        return;
      }

      const QRCode = (await import('qrcode')).default;
      const jsPDF = (await import('jspdf')).default;
      
      // Calculate field count for grid configuration (excluding nombre and codigo_qr_barra)
      let fieldCount = 0;
      if (selectedFields.codigo) fieldCount++;
      if (selectedFields.categoria) fieldCount++;
      if (selectedFields.precio_cup) fieldCount++;
      if (selectedFields.costo_cup) fieldCount++;
      if (selectedFields.precio_usd) fieldCount++;
      if (selectedFields.costo_usd) fieldCount++;
      if (selectedFields.nota) fieldCount++;
      if (selectedFields.cantidad) fieldCount++;
      if (selectedFields.sufijo) fieldCount++;
      
      const pdf = new jsPDF();
      const pageWidth = 210;
      const pageHeight = 297;
      const pageMargin = 10;
      const cols = 4; // Changed from 3 to 4 to match APK
      const cellMargin = 5;
      const cellWidth = (pageWidth - pageMargin * 2 - cellMargin * (cols - 1)) / cols;
      
      let currentPage = pdf;
      let currentY = pageMargin;
      
      // Process products in rows
      for (let i = 0; i < allProductos.length; i += cols) {
        // Get products for this row
        const rowProducts = allProductos.slice(i, i + cols);
        
        // Calculate cell heights for all products in this row
        const rowCellHeights = rowProducts.map(producto => {
          const codigo = producto.codigos?.[0]?.codigo_barras_ean || 'N/A';
          
          let contentHeight = 10;
          
          if (selectedFields.codigo_qr_barra) {
            const qrSize = cellWidth * 0.55;
            contentHeight += qrSize + 8;
          }
          
          const textLines = [];
          if (selectedFields.nombre) textLines.push({ text: `Nombre: ${producto.nombre}`, isPrice: false });
          if (selectedFields.categoria) textLines.push({ text: `Categoría: ${producto.categoria || 'N/A'}`, isPrice: false });
          if (selectedFields.sufijo) textLines.push({ text: `Sufijo: ${producto.producto?.sufijo || producto.sufijo || 'N/A'}`, isPrice: false });
          if (selectedFields.precio_cup) textLines.push({ text: `Precio: ${parseFloat(getProductPrice(producto)).toFixed(2)} (c/u)`, isPrice: true });
          if (selectedFields.costo_cup) textLines.push({ text: `Costo: ${parseFloat(getProductCost(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.precio_usd) textLines.push({ text: `Precio: ${parseFloat(getProductPriceUSD(producto)).toFixed(2)} (usd)`, isPrice: true });
          if (selectedFields.costo_usd) textLines.push({ text: `Costo USD: ${parseFloat(getProductCostUSD(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.nota) textLines.push({ text: `Nota: ${producto.producto?.nota || producto.nota || 'N/A'}`, isPrice: false });
          if (selectedFields.cantidad) textLines.push({ text: `Cantidad: ${calculateTotalQuantity(producto)}`, isPrice: false });
          
          const fontSize = 12;
          for (let j = 0; j < textLines.length; j++) {
            const line = textLines[j];
            const lineFontSize = line.isPrice ? 18 : fontSize;
            if (line.isPrice && j > 0) {
              contentHeight += 18;
            }
            const maxWidth = cellWidth - 10;
            const splitText = pdf.splitTextToSize(line.text, maxWidth);
            contentHeight += splitText.length * lineFontSize;
            if (j < textLines.length - 1) {
              contentHeight += line.isPrice ? 4 : 2;
            }
          }
          
          return contentHeight + 10;
        });
        
        // Use the maximum height for this row
        const rowHeight = Math.max(...rowCellHeights);
        
        // Check if we need a new page
        if (currentY + rowHeight > pageHeight - pageMargin) {
          currentY = pageMargin;
          currentPage.addPage();
        }
        
        // Draw all cells in this row
        for (let colIndex = 0; colIndex < rowProducts.length; colIndex++) {
          const producto = rowProducts[colIndex];
          const codigo = producto.codigos?.[0]?.codigo_barras_ean || 'N/A';
          const cellHeight = rowCellHeights[colIndex];
          
          const x = pageMargin + colIndex * (cellWidth + cellMargin);
          const y = currentY;
          
          // Draw rectangle
          currentPage.rect(x, y, cellWidth, cellHeight);
          currentPage.setDrawColor(0, 0, 0);
          currentPage.setLineWidth(0.5);
          
          let textY;
          
          if (selectedFields.codigo_qr_barra) {
            const qrSize = cellWidth * 0.55;
            const qrDataUrl = await QRCode.toDataURL(codigo, {
              width: qrSize * 10,
              margin: 0
            });
            
            const qrX = x + (cellWidth - qrSize) / 2;
            const qrY = y + 5;
            
            currentPage.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
            textY = qrY + qrSize + 8;
          } else {
            textY = y + 20;
          }
          
          // Draw text with wrapping for long names
          currentPage.setFont('helvetica', 'bold');
          
          const textLines = [];
          if (selectedFields.nombre) textLines.push({ text: `Nombre: ${producto.nombre}`, isPrice: false });
          if (selectedFields.categoria) textLines.push({ text: `Categoría: ${producto.categoria || 'N/A'}`, isPrice: false });
          if (selectedFields.sufijo) textLines.push({ text: `Sufijo: ${producto.producto?.sufijo || producto.sufijo || 'N/A'}`, isPrice: false });
          if (selectedFields.precio_cup) textLines.push({ text: `Precio: ${parseFloat(getProductPrice(producto)).toFixed(2)} (c/u)`, isPrice: true });
          if (selectedFields.costo_cup) textLines.push({ text: `Costo: ${parseFloat(getProductCost(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.precio_usd) textLines.push({ text: `Precio: ${parseFloat(getProductPriceUSD(producto)).toFixed(2)} (usd)`, isPrice: true });
          if (selectedFields.costo_usd) textLines.push({ text: `Costo USD: ${parseFloat(getProductCostUSD(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.nota) textLines.push({ text: `Nota: ${producto.producto?.nota || producto.nota || 'N/A'}`, isPrice: false });
          if (selectedFields.cantidad) textLines.push({ text: `Cantidad: ${calculateTotalQuantity(producto)}`, isPrice: false });
          
          const fontSize = 12;
          for (const line of textLines) {
            const lineFontSize = line.isPrice ? 18 : fontSize;
            currentPage.setFontSize(lineFontSize);
            
            const maxWidth = cellWidth - 10;
            const splitText = currentPage.splitTextToSize(line.text, maxWidth);
            
            for (const textLine of splitText) {
              const textWidth = currentPage.getTextWidth(textLine);
              const textX = x + (cellWidth - textWidth) / 2;
              currentPage.text(textLine, textX, textY);
              textY += lineFontSize + 2;
              
              if (textY > y + cellHeight - 5) break;
            }
            
            const isLastLine = textLines.indexOf(line) === textLines.length - 1;
            const spacing = isLastLine ? 0 : (line.isPrice ? 4 : 2);
            textY += spacing;
            
            if (textY > y + cellHeight - 5) break;
          }
        }
        
        // Move to next row
        currentY += rowHeight + cellMargin;
      }
      
      pdf.save(`codigos_qr_${new Date().toISOString().split('T')[0]}.pdf`);
      showToast({ type: 'success', message: 'Códigos QR exportados correctamente' });
    } catch (err: any) {
      showToast({ type: 'error', message: 'Error al exportar QR: ' + err.message });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportToBarcode = async () => {
    try {
      setIsExporting(true);
      
      // Fetch all products for export
      const allData = await getProductos(filters, 1, 10000);
      const allProductos = allData.data || [];
      
      if (allProductos.length === 0) {
        showToast({ type: 'warning', message: 'No hay productos para exportar' });
        return;
      }

      const JsBarcode = (await import('jsbarcode')).default;
      const jsPDF = (await import('jspdf')).default;
      
      // Calculate field count for grid configuration (excluding nombre and codigo_qr_barra)
      let fieldCount = 0;
      if (selectedFields.codigo) fieldCount++;
      if (selectedFields.categoria) fieldCount++;
      if (selectedFields.precio_cup) fieldCount++;
      if (selectedFields.costo_cup) fieldCount++;
      if (selectedFields.precio_usd) fieldCount++;
      if (selectedFields.costo_usd) fieldCount++;
      if (selectedFields.nota) fieldCount++;
      if (selectedFields.cantidad) fieldCount++;
      if (selectedFields.sufijo) fieldCount++;
      
      const pdf = new jsPDF();
      const pageWidth = 210;
      const pageHeight = 297;
      const pageMargin = 10;
      const cols = 4; // Changed from 3 to 4 to match APK
      const cellMargin = 5;
      const cellWidth = (pageWidth - pageMargin * 2 - cellMargin * (cols - 1)) / cols;
      
      let currentPage = pdf;
      let currentY = pageMargin;
      
      // Process products in rows
      for (let i = 0; i < allProductos.length; i += cols) {
        // Get products for this row
        const rowProducts = allProductos.slice(i, i + cols);
        
        // Calculate cell heights for all products in this row
        const rowCellHeights = rowProducts.map(producto => {
          const codigo = producto.codigos?.[0]?.codigo_barras_ean || 'N/A';
          
          let contentHeight = 10;
          
          if (selectedFields.codigo_qr_barra) {
            const barcodeHeight = 30;
            contentHeight += barcodeHeight + 8;
          }
          
          const textLines = [];
          if (selectedFields.nombre) textLines.push({ text: `Nombre: ${producto.nombre}`, isPrice: false });
          if (selectedFields.categoria) textLines.push({ text: `Categoría: ${producto.categoria || 'N/A'}`, isPrice: false });
          if (selectedFields.sufijo) textLines.push({ text: `Sufijo: ${producto.producto?.sufijo || producto.sufijo || 'N/A'}`, isPrice: false });
          if (selectedFields.precio_cup) textLines.push({ text: `Precio: ${parseFloat(getProductPrice(producto)).toFixed(2)} (c/u)`, isPrice: true });
          if (selectedFields.costo_cup) textLines.push({ text: `Costo: ${parseFloat(getProductCost(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.precio_usd) textLines.push({ text: `Precio: ${parseFloat(getProductPriceUSD(producto)).toFixed(2)} (usd)`, isPrice: true });
          if (selectedFields.costo_usd) textLines.push({ text: `Costo USD: ${parseFloat(getProductCostUSD(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.nota) textLines.push({ text: `Nota: ${producto.producto?.nota || producto.nota || 'N/A'}`, isPrice: false });
          if (selectedFields.cantidad) textLines.push({ text: `Cantidad: ${calculateTotalQuantity(producto)}`, isPrice: false });
          
          const fontSize = 12;
          for (let j = 0; j < textLines.length; j++) {
            const line = textLines[j];
            const lineFontSize = line.isPrice ? 18 : fontSize;
            if (line.isPrice && j > 0) {
              contentHeight += 18;
            }
            const maxWidth = cellWidth - 10;
            const splitText = pdf.splitTextToSize(line.text, maxWidth);
            contentHeight += splitText.length * lineFontSize;
            if (j < textLines.length - 1) {
              contentHeight += line.isPrice ? 4 : 2;
            }
          }
          
          return contentHeight + 10;
        });
        
        // Use the maximum height for this row
        const rowHeight = Math.max(...rowCellHeights);
        
        // Check if we need a new page
        if (currentY + rowHeight > pageHeight - pageMargin) {
          currentY = pageMargin;
          currentPage.addPage();
        }
        
        // Draw all cells in this row
        rowProducts.forEach((producto, colIndex) => {
          const codigo = producto.codigos?.[0]?.codigo_barras_ean || 'N/A';
          const cellHeight = rowCellHeights[colIndex];
          
          const x = pageMargin + colIndex * (cellWidth + cellMargin);
          const y = currentY;
          
          // Draw rectangle
          currentPage.rect(x, y, cellWidth, cellHeight);
          currentPage.setDrawColor(0, 0, 0);
          currentPage.setLineWidth(0.5);
          
          let textY;
          
          if (selectedFields.codigo_qr_barra) {
            const barcodeWidth = cellWidth * 0.8;
            const barcodeHeight = 30;
            
            const canvas = document.createElement('canvas');
            try {
              JsBarcode(canvas, codigo, {
                format: 'CODE128',
                width: 2,
                height: 40,
                displayValue: true,
                margin: 0
              });
              
              const barcodeDataUrl = canvas.toDataURL();
              const barcodeX = x + (cellWidth - barcodeWidth) / 2;
              const barcodeY = y + 5;
              
              currentPage.addImage(barcodeDataUrl, 'PNG', barcodeX, barcodeY, barcodeWidth, barcodeHeight);
              textY = barcodeY + barcodeHeight + 8;
            } catch (e) {
              textY = y + 20;
            }
          } else {
            textY = y + 20;
          }
          
          // Draw text with wrapping for long names
          currentPage.setFont('helvetica', 'bold');
          
          const textLines = [];
          if (selectedFields.nombre) textLines.push({ text: `Nombre: ${producto.nombre}`, isPrice: false });
          if (selectedFields.categoria) textLines.push({ text: `Categoría: ${producto.categoria || 'N/A'}`, isPrice: false });
          if (selectedFields.sufijo) textLines.push({ text: `Sufijo: ${producto.producto?.sufijo || producto.sufijo || 'N/A'}`, isPrice: false });
          if (selectedFields.precio_cup) textLines.push({ text: `Precio: ${parseFloat(getProductPrice(producto)).toFixed(2)} (c/u)`, isPrice: true });
          if (selectedFields.costo_cup) textLines.push({ text: `Costo: ${parseFloat(getProductCost(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.precio_usd) textLines.push({ text: `Precio: ${parseFloat(getProductPriceUSD(producto)).toFixed(2)} (usd)`, isPrice: true });
          if (selectedFields.costo_usd) textLines.push({ text: `Costo USD: ${parseFloat(getProductCostUSD(producto)).toFixed(2)}`, isPrice: false });
          if (selectedFields.nota) textLines.push({ text: `Nota: ${producto.producto?.nota || producto.nota || 'N/A'}`, isPrice: false });
          if (selectedFields.cantidad) textLines.push({ text: `Cantidad: ${calculateTotalQuantity(producto)}`, isPrice: false });
          
          const fontSize = 12;
          for (const line of textLines) {
            const lineFontSize = line.isPrice ? 18 : fontSize;
            currentPage.setFontSize(lineFontSize);
            
            const maxWidth = cellWidth - 10;
            const splitText = currentPage.splitTextToSize(line.text, maxWidth);
            
            for (const textLine of splitText) {
              const textWidth = currentPage.getTextWidth(textLine);
              const textX = x + (cellWidth - textWidth) / 2;
              currentPage.text(textLine, textX, textY);
              textY += lineFontSize + 2;
              
              if (textY > y + cellHeight - 5) break;
            }
            
            const isLastLine = textLines.indexOf(line) === textLines.length - 1;
            const spacing = isLastLine ? 0 : (line.isPrice ? 4 : 2);
            textY += spacing;
            
            if (textY > y + cellHeight - 5) break;
          }
        });
        
        // Move to next row
        currentY += rowHeight + cellMargin;
      }
      
      pdf.save(`codigos_barra_${new Date().toISOString().split('T')[0]}.pdf`);
      showToast({ type: 'success', message: 'Códigos de barra exportados correctamente' });
    } catch (err: any) {
      showToast({ type: 'error', message: 'Error al exportar códigos de barra: ' + err.message });
    } finally {
      setIsExporting(false);
    }
  };

  const handleFieldSelectionConfirm = async () => {
    setShowFieldSelectionModal(false);
    
    if (exportType === 'inventory_excel') {
      await handleExportToExcel();
    } else if (exportType === 'inventory_pdf') {
      await handleExportToPDF();
    } else if (exportType === 'qr') {
      await handleExportToQR();
    } else if (exportType === 'barcode') {
      await handleExportToBarcode();
    }
  };

  // Helper functions for price and quantity calculations
  const calculateTotalQuantity = (producto: any) => {
    if (!producto.tiendas_servicio || producto.tiendas_servicio.length === 0) {
      return 0;
    }

    if (filters.id_tienda && filters.id_tienda !== '') {
      const tiendaServicio = producto.tiendas_servicio.find((ts: any) => ts.id_tienda === parseInt(filters.id_tienda));
      return tiendaServicio?.cantidad || 0;
    }
    
    let visibleTiendasServicio = producto.tiendas_servicio;
    if (!canViewAllStores && user?.id_tienda) {
      visibleTiendasServicio = producto.tiendas_servicio.filter((ts: any) => ts.id_tienda === user.id_tienda);
    }

    return visibleTiendasServicio.reduce((sum: number, ts: any) => sum + (parseFloat(ts.cantidad) || 0), 0);
  };

  const getProductPrice = (producto: any) => {
    if (producto.producto?.precio_cup !== null && producto.producto?.precio_cup !== undefined) {
      return producto.producto.precio_cup;
    }

    if (!producto.tiendas_servicio || producto.tiendas_servicio.length === 0) {
      return 0;
    }

    let visibleTiendasServicio = producto.tiendas_servicio;
    if (!canViewAllStores && user?.id_tienda) {
      visibleTiendasServicio = producto.tiendas_servicio.filter((ts: any) => ts.id_tienda === user.id_tienda);
    }

    if (filters.id_tienda) {
      const tiendaServicio = visibleTiendasServicio.find((ts: any) => ts.id_tienda === parseInt(filters.id_tienda));
      return tiendaServicio?.precio_cup || 0;
    } else {
      return visibleTiendasServicio[0]?.precio_cup || 0;
    }
  };

  const getProductPriceUSD = (producto: any) => {
    if (producto.producto?.precio_usd !== null && producto.producto?.precio_usd !== undefined) {
      return producto.producto.precio_usd;
    }

    if (!producto.tiendas_servicio || producto.tiendas_servicio.length === 0) {
      return 0;
    }

    let visibleTiendasServicio = producto.tiendas_servicio;
    if (!canViewAllStores && user?.id_tienda) {
      visibleTiendasServicio = producto.tiendas_servicio.filter((ts: any) => ts.id_tienda === user.id_tienda);
    }

    if (filters.id_tienda) {
      const tiendaServicio = visibleTiendasServicio.find((ts: any) => ts.id_tienda === parseInt(filters.id_tienda));
      return tiendaServicio?.precio_usd || 0;
    } else {
      return visibleTiendasServicio[0]?.precio_usd || 0;
    }
  };

  const getProductCost = (producto: any) => {
    if (producto.producto?.costo_cup !== null && producto.producto?.costo_cup !== undefined) {
      return producto.producto.costo_cup;
    }

    if (!producto.tiendas_servicio || producto.tiendas_servicio.length === 0) {
      return 0;
    }

    let visibleTiendasServicio = producto.tiendas_servicio;
    if (!canViewAllStores && user?.id_tienda) {
      visibleTiendasServicio = producto.tiendas_servicio.filter((ts: any) => ts.id_tienda === user.id_tienda);
    }

    if (filters.id_tienda) {
      const tiendaServicio = visibleTiendasServicio.find((ts: any) => ts.id_tienda === parseInt(filters.id_tienda));
      return tiendaServicio?.costo_cup || 0;
    } else {
      return visibleTiendasServicio[0]?.costo_cup || 0;
    }
  };

  const getProductCostUSD = (producto: any) => {
    if (producto.producto?.costo_usd !== null && producto.producto?.costo_usd !== undefined) {
      return producto.producto.costo_usd;
    }

    if (!producto.tiendas_servicio || producto.tiendas_servicio.length === 0) {
      return 0;
    }

    let visibleTiendasServicio = producto.tiendas_servicio;
    if (!canViewAllStores && user?.id_tienda) {
      visibleTiendasServicio = producto.tiendas_servicio.filter((ts: any) => ts.id_tienda === user.id_tienda);
    }

    if (filters.id_tienda) {
      const tiendaServicio = visibleTiendasServicio.find((ts: any) => ts.id_tienda === parseInt(filters.id_tienda));
      return tiendaServicio?.costo_usd || 0;
    } else {
      return visibleTiendasServicio[0]?.costo_usd || 0;
    }
  };

  const wrapTextByWords = (text: string, maxCharsPerLine: number) => {
    if (text.length <= maxCharsPerLine) {
      return text;
    }

    const words = text.split(' ');
    const lines = [];
    let currentLine = '';

    for (const word of words) {
      if (currentLine.length === 0) {
        currentLine = word;
      } else if (currentLine.length + 1 + word.length <= maxCharsPerLine) {
        currentLine += ' ' + word;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }

    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    return lines.join('\n');
  };

  const hasDifferentPricesAcrossStores = (productos: any[]) => {
    let visibleTiendas = tiendas;
    if (!canViewAllStores && user?.id_tienda) {
      visibleTiendas = tiendas.filter(t => t.id_tienda === user.id_tienda);
    }

    if (visibleTiendas.length <= 1) {
      return false;
    }

    for (const producto of productos) {
      if (!producto.tiendas_servicio || producto.tiendas_servicio.length === 0) {
        continue;
      }

      let visibleTiendasServicio = producto.tiendas_servicio;
      if (!canViewAllStores && user?.id_tienda) {
        visibleTiendasServicio = producto.tiendas_servicio.filter((ts: any) => ts.id_tienda === user.id_tienda);
      }

      if (visibleTiendasServicio.length <= 1) {
        continue;
      }

      const firstPrice = visibleTiendasServicio[0]?.precio_cup;
      const firstCost = visibleTiendasServicio[0]?.costo_cup;
      const firstPriceUSD = visibleTiendasServicio[0]?.precio_usd;
      const firstCostUSD = visibleTiendasServicio[0]?.costo_usd;

      for (let i = 1; i < visibleTiendasServicio.length; i++) {
        const current = visibleTiendasServicio[i];
        if (current?.precio_cup !== firstPrice || 
            current?.costo_cup !== firstCost ||
            current?.precio_usd !== firstPriceUSD ||
            current?.costo_usd !== firstCostUSD) {
          return true;
        }
      }
    }

    return false;
  };

  return (
    <>
      <Toast
        visible={toast.visible}
        type={toast.type}
        message={toast.message}
        code={toast.code}
        duration={toast.duration}
        onHide={hideToast}
        toastKey={toast.key}
      />
      
      {/* ConfirmDialog is now global via GlobalConfirmDialog in layout */}
      <SidebarNavigation 
        currentRoute="Productos" 
        ref={sidebarNavRef}
      />

      <div 
        className="min-h-screen"
        style={{ backgroundColor: colors.background }}
      >
        <Header 
          onMenuPress={handleMenuPress}
          onThemePress={toggleTheme}
          onNotificationsPress={handleNotificationsPress}
          onProfilePress={handleProfilePress}
          onViewModeToggle={toggleViewMode}
          showViewToggle={true}
          viewMode={viewMode === 'card' ? 'table' : 'grid'}
          isDark={isDarkMode}
          title="Abacus"
          showLogo={true}
          currentRoute="Productos"
        />

        <div style={{ 
          marginTop: '80px',
          marginRight: 'auto',
          marginBottom: '0',
          marginLeft: isDesktop ? '120px' : 'auto',
          paddingTop: isMobile ? '20px' : isTablet ? '32px' : '20px',
          paddingRight: isMobile ? '20px' : isTablet ? '32px' : '40px',
          paddingBottom: '120px',
          paddingLeft: isMobile ? '20px' : isTablet ? '32px' : '40px',
          maxWidth: isDesktop ? 'calc(100% - 120px)' : '100%',
        }}>
          {/* Desktop Layout */}
          {isDesktop ? (
            <>
              {/* Page Title - Top Left */}
              <div className="mb-4">
                <h1 
                  className="text-2xl font-bold"
                  style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
                >
                  Gestión de Productos
                </h1>
              </div>

              {/* Filter Section - Horizontal */}
              <div 
                className="rounded-2xl p-4 mb-4 shadow-lg"
                style={{ backgroundColor: colors.surface }}
              >
                <div className="flex justify-between items-center mb-4">
                  <h2 
                    className="text-lg font-bold"
                    style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
                  >
                    Filtros
                  </h2>
                </div>

                {/* All filters always visible */}
                <div className="flex items-center gap-3 flex-wrap">
                  {/* Nombre */}
                  <div className="flex-1">
                    <label 
                      className="block text-sm font-medium mb-2"
                      style={{ color: colors.outline }}
                    >
                      Nombre
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        fontFamily: 'Inter, sans-serif'
                      }}
                      placeholder="Buscar por nombre..."
                      value={filters.nombre}
                      onChange={(e) => setFilters(prev => ({ ...prev, nombre: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                  </div>

                  {/* Código */}
                  <div className="flex-1">
                    <label 
                      className="block text-sm font-medium mb-2"
                      style={{ color: colors.outline }}
                    >
                      Código
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        fontFamily: 'Inter, sans-serif'
                      }}
                      placeholder="Código..."
                      value={filters.codigo}
                      onChange={(e) => setFilters(prev => ({ ...prev, codigo: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                  </div>

                  {/* Categoría */}
                  <div className="flex-1 min-w-[150px]">
                    <label 
                      className="block text-sm font-medium mb-2"
                      style={{ color: colors.outline }}
                    >
                      Categoría
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        fontFamily: 'Inter, sans-serif'
                      }}
                      placeholder="Categoría..."
                      value={filters.categoria}
                      onChange={(e) => setFilters(prev => ({ ...prev, categoria: e.target.value }))}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                  </div>

                  {/* Tienda */}
                  <div className="flex-1 relative">
                    <div className="flex justify-between items-center mb-2">
                      <label 
                        className="block text-sm font-medium"
                        style={{ color: colors.outline }}
                      >
                        Tienda
                      </label>
                      <button
                        onClick={() => setShowTiendaInfoModal(true)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                      >
                        <AlertCircle size={16} style={{ color: colors.primary }} />
                      </button>
                    </div>
                    <button
                      className="w-full rounded-lg px-3 py-2 border flex justify-between items-center"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: filters.id_tienda ? colors.onSurface : colors.outline,
                        borderColor: colors.outlineVariant,
                        fontFamily: 'Inter, sans-serif'
                      }}
                      onClick={() => {
                        console.log('[ProductosPage] Tienda dropdown clicked:', {
                          canViewAllStores,
                          showTiendaDropdown,
                          hasLoadedAllTiendas,
                          isLoadingTiendas
                        });
                        if (canViewAllStores) {
                          setShowTiendaDropdown(!showTiendaDropdown);
                          if (!hasLoadedAllTiendas && !isLoadingTiendas) {
                            fetchTiendas();
                          }
                        }
                      }}
                    >
                      <span className="truncate">
                        {tiendas.find(t => t.id_tienda === parseInt(filters.id_tienda))?.nombre || 'Todas'}
                      </span>
                      {showTiendaDropdown ? (
                        <ChevronUp size={16} style={{ color: colors.outline }} />
                      ) : (
                        <ChevronDown size={16} style={{ color: colors.outline }} />
                      )}
                    </button>
                    
                    {showTiendaDropdown && (
                      <div 
                        className="absolute z-10 w-full mt-1 rounded-lg border overflow-hidden max-h-60 overflow-y-auto"
                        style={{ 
                          backgroundColor: colors.surface, 
                          borderColor: colors.outlineVariant
                        }}
                      >
                        {isLoadingTiendas ? (
                          <div className="flex items-center justify-center py-4 gap-2">
                            <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }} />
                            <span style={{ color: colors.outline, fontSize: '14px' }}>Cargando...</span>
                          </div>
                        ) : (
                          <>
                            <input
                              type="text"
                              className="w-full px-3 py-2 border-b"
                              style={{ 
                                backgroundColor: colors.background, 
                                color: colors.onSurface, 
                                borderColor: colors.outlineVariant,
                                fontFamily: 'Inter, sans-serif'
                              }}
                              placeholder="Buscar tienda..."
                              value={tiendaSearchText}
                              onChange={(e) => setTiendaSearchText(e.target.value)}
                            />
                            {canViewAllStores && (
                              <button
                                className="w-full px-3 py-2 text-left border-b hover:bg-black/5 transition-colors"
                                style={{ 
                                  color: colors.onSurface,
                                  borderColor: 'rgba(0,0,0,0.05)',
                                  fontFamily: 'Inter, sans-serif'
                                }}
                                onClick={() => {
                                  setFilters(prev => ({ ...prev, id_tienda: '' }));
                                  setShowTiendaDropdown(false);
                                  setTiendaSearchText('');
                                  setPagination(prev => ({ ...prev, currentPage: 1 }));
                                  fetchProductos(null);
                                }}
                              >
                                Todas
                              </button>
                            )}
                            {tiendas
                              .filter(t => t.nombre.toLowerCase().includes(tiendaSearchText.toLowerCase()))
                              .map((tienda) => (
                                <button
                                  key={tienda.id_tienda}
                                  className="w-full px-3 py-2 text-left hover:bg-black/5 transition-colors"
                                  style={{ 
                                    color: colors.onSurface,
                                    fontFamily: 'Inter, sans-serif'
                                  }}
                                  onClick={() => {
                                    const newIdTienda = tienda.id_tienda.toString();
                                    setFilters(prev => ({ ...prev, id_tienda: newIdTienda }));
                                    setShowTiendaDropdown(false);
                                    setTiendaSearchText('');
                                    setPagination(prev => ({ ...prev, currentPage: 1 }));
                                    fetchProductos(newIdTienda);
                                  }}
                                >
                                  {tienda.nombre}
                                </button>
                              ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Estado */}
                  <div className="flex-1">
                    <label 
                      className="block text-sm font-medium mb-2"
                      style={{ color: colors.outline }}
                    >
                      Estado
                    </label>
                    <div className="flex gap-1">
                      <button
                        className="flex-1 rounded-lg px-3 py-2 border transition-colors font-medium text-sm h-10"
                        style={{ 
                          backgroundColor: filters.esvendible === '' ? '#9E9E9E' : '#E0E0E0',
                          color: filters.esvendible === '' ? '#fff' : '#9E9E9E',
                          borderColor: colors.outlineVariant
                        }}
                        onClick={() => setFilters(prev => ({ ...prev, esvendible: '' }))}
                      >
                        Todos
                      </button>
                      <button
                        className="flex-1 rounded-lg px-3 py-2 border transition-colors font-medium text-sm h-10"
                        style={{ 
                          backgroundColor: filters.esvendible === 'true' ? '#4CAF50' : '#E0E0E0',
                          color: filters.esvendible === 'true' ? '#fff' : '#9E9E9E',
                          borderColor: colors.outlineVariant
                        }}
                        onClick={() => setFilters(prev => ({ ...prev, esvendible: 'true' }))}
                      >
                        Vendible
                      </button>
                      <button
                        className="flex-1 rounded-lg px-2 py-2 border transition-colors font-medium text-xs h-10"
                        style={{ 
                          backgroundColor: filters.esvendible === 'false' ? '#F44336' : '#E0E0E0',
                          color: filters.esvendible === 'false' ? '#fff' : '#9E9E9E',
                          borderColor: colors.outlineVariant
                        }}
                        onClick={() => setFilters(prev => ({ ...prev, esvendible: 'false' }))}
                      >
                        No vendible
                      </button>
                    </div>
                  </div>
                </div>

                {/* Cantidad fields on second row */}
                <div className="flex items-center gap-3 flex-wrap mt-3">
                  {/* Cantidad Mínima */}
                  <div className="w-[110px]">
                    <label 
                      className="block text-sm font-medium mb-2"
                      style={{ color: colors.outline }}
                    >
                      Cantidad Mínima
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        fontFamily: 'Inter, sans-serif'
                      }}
                      placeholder="Mínima..."
                      value={filters.cantidad_min}
                      onChange={(e) => setFilters(prev => ({ ...prev, cantidad_min: e.target.value }))}
                    />
                  </div>

                  {/* Cantidad Máxima */}
                  <div className="w-[110px]">
                    <label 
                      className="block text-sm font-medium mb-2"
                      style={{ color: colors.outline }}
                    >
                      Cantidad Máxima
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        fontFamily: 'Inter, sans-serif'
                      }}
                      placeholder="Máxima..."
                      value={filters.cantidad_max}
                      onChange={(e) => setFilters(prev => ({ ...prev, cantidad_max: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-3 mb-4">
                <button
                  className="rounded-lg px-4 py-2 flex items-center justify-center gap-2 border-2 transition-colors hover:opacity-80"
                  style={{ 
                    backgroundColor: colors.surface, 
                    borderColor: colors.outlineVariant,
                    color: colors.onSurface
                  }}
                  onClick={handleClearFilters}
                >
                  <RefreshCw size={16} />
                  <span>Limpiar</span>
                </button>
                <button
                  className="rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors hover:opacity-80 disabled:opacity-50"
                  style={{ backgroundColor: colors.primary, color: '#fff' }}
                  onClick={handleSearch}
                  disabled={isSearching}
                >
                  {isSearching ? (
                    <div className="w-4 h-4 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: '#fff', borderTopColor: 'transparent' }} />
                  ) : (
                    <>
                      <Search size={16} />
                      <span>Buscar</span>
                    </>
                  )}
                </button>
                {isAdmin && (
                  <button
                    className="rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors hover:opacity-90"
                    style={{ backgroundColor: colors.primary, color: '#fff' }}
                    onClick={handleAdd}
                  >
                    <Plus size={16} />
                    <span>Agregar Producto</span>
                  </button>
                )}
                <button
                  className="rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors hover:opacity-90"
                  style={{ backgroundColor: colors.primary, color: '#fff' }}
                  onClick={() => setShowExportModal(true)}
                >
                  <Download size={16} />
                  <span>Exportar Datos</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Mobile/Tablet Layout - Original */}
              {/* Page Title */}
              <div className="text-center mb-6 mt-4">
                <h1 
                  className="text-2xl md:text-3xl font-bold"
                  style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
                >
                  Gestión de Productos
                </h1>
              </div>

              {/* Filter Section - Wrapped to maintain compact width */}
              <div style={{ maxWidth: '56rem', margin: '0 auto' }}>
              <div 
                className="rounded-2xl p-5 mb-6 shadow-lg"
                style={{ backgroundColor: colors.surface }}
              >
                <div className="flex justify-between items-center mb-4">
                  <h2 
                    className="text-lg font-bold"
                    style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
                  >
                    Filtros
                  </h2>
                  <button
                    className="w-10 h-10 rounded-lg flex items-center justify-center border-2 transition-colors hover:opacity-80"
                    style={{ 
                      backgroundColor: isDarkMode ? colors.primaryContainer : '#E3F2FD',
                      borderColor: colors.primary 
                    }}
                    onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  >
                    {showAdvancedFilters ? (
                      <ChevronUp size={24} style={{ color: isDarkMode ? colors.primary : '#1976D2' }} />
                    ) : (
                      <ChevronDown size={24} style={{ color: isDarkMode ? colors.primary : '#1976D2' }} />
                    )}
                  </button>
                </div>

                <div className="mb-4">
                  <label 
                    className="block text-sm font-medium mb-2"
                    style={{ color: colors.outline }}
                  >
                    Nombre
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 md:px-4 md:py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant,
                      fontFamily: 'Inter, sans-serif'
                    }}
                    placeholder="Buscar por nombre..."
                    value={filters.nombre}
                    onChange={(e) => setFilters(prev => ({ ...prev, nombre: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  />
                </div>

                <div className="mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <label 
                      className="block text-sm font-medium"
                      style={{ color: colors.outline }}
                    >
                      Tienda
                    </label>
                    <button
                      onClick={() => setShowTiendaInfoModal(true)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                    >
                      <AlertCircle size={18} style={{ color: colors.primary }} />
                    </button>
                  </div>
                  <button
                    className="w-full rounded-lg px-4 py-3 border flex justify-between items-center"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: filters.id_tienda ? colors.onSurface : colors.outline,
                      borderColor: colors.outlineVariant,
                      fontFamily: 'Inter, sans-serif'
                    }}
                    onClick={() => {
                      console.log('[ProductosPage] Table Tienda dropdown clicked:', {
                        canViewAllStores,
                        showTiendaDropdown,
                        hasLoadedAllTiendas,
                        isLoadingTiendas
                      });
                      if (canViewAllStores) {
                        setShowTiendaDropdown(!showTiendaDropdown);
                        if (!hasLoadedAllTiendas && !isLoadingTiendas) {
                          fetchTiendas();
                        }
                      }
                    }}
                  >
                    <span>
                      {tiendas.find(t => t.id_tienda === parseInt(filters.id_tienda))?.nombre || 'Todas las tiendas'}
                    </span>
                    {showTiendaDropdown ? (
                      <ChevronUp size={20} style={{ color: colors.outline }} />
                    ) : (
                      <ChevronDown size={20} style={{ color: colors.outline }} />
                    )}
                  </button>
                  
                  {showTiendaDropdown && (
                    <div 
                      className="mt-2 rounded-lg border overflow-hidden"
                      style={{ 
                        backgroundColor: colors.surface, 
                        borderColor: colors.outlineVariant,
                        maxHeight: '200px',
                        overflowY: 'auto'
                      }}
                    >
                      {isLoadingTiendas ? (
                        <div className="flex items-center justify-center py-4 gap-2">
                          <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }} />
                          <span style={{ color: colors.outline, fontSize: '14px' }}>Cargando tiendas...</span>
                        </div>
                      ) : (
                        <>
                          <input
                            type="text"
                            className="w-full px-4 py-2 border-b"
                            style={{ 
                              backgroundColor: colors.background, 
                              color: colors.onSurface, 
                              borderColor: colors.outlineVariant,
                              fontFamily: 'Inter, sans-serif'
                            }}
                            placeholder="Buscar tienda..."
                            value={tiendaSearchText}
                            onChange={(e) => setTiendaSearchText(e.target.value)}
                          />
                          {canViewAllStores && (
                            <button
                              className="w-full px-4 py-3 text-left border-b hover:bg-black/5 transition-colors"
                              style={{ 
                                color: colors.onSurface,
                                borderColor: 'rgba(0,0,0,0.05)',
                                fontFamily: 'Inter, sans-serif'
                              }}
                              onClick={() => {
                                setFilters(prev => ({ ...prev, id_tienda: '' }));
                                setShowTiendaDropdown(false);
                                setTiendaSearchText('');
                                setPagination(prev => ({ ...prev, currentPage: 1 }));
                                fetchProductos(null);
                              }}
                            >
                              Todas las tiendas
                            </button>
                          )}
                          {tiendas
                            .filter(t => t.nombre.toLowerCase().includes(tiendaSearchText.toLowerCase()))
                            .map((tienda) => (
                              <button
                                key={tienda.id_tienda}
                                className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                                style={{ 
                                  color: colors.onSurface,
                                  fontFamily: 'Inter, sans-serif'
                                }}
                                onClick={() => {
                                  const newIdTienda = tienda.id_tienda.toString();
                                  setFilters(prev => ({ ...prev, id_tienda: newIdTienda }));
                                  setShowTiendaDropdown(false);
                                  setTiendaSearchText('');
                                  setPagination(prev => ({ ...prev, currentPage: 1 }));
                                  fetchProductos(newIdTienda);
                                }}
                              >
                                {tienda.nombre}
                              </button>
                            ))}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {showAdvancedFilters && (
                  <>
                    <div className="mb-4">
                      <label 
                        className="block text-sm font-medium mb-2"
                        style={{ color: colors.outline }}
                      >
                        Código
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          className="flex-1 rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                          style={{ 
                            backgroundColor: colors.background, 
                            color: colors.onSurface, 
                            borderColor: colors.outlineVariant,
                            fontFamily: 'Inter, sans-serif'
                          }}
                          placeholder="Buscar por código de barras..."
                          value={filters.codigo}
                          onChange={(e) => setFilters(prev => ({ ...prev, codigo: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        />
                        <button
                          className="w-12 h-12 rounded-lg flex items-center justify-center border-2 transition-colors hover:opacity-80"
                          style={{ 
                            backgroundColor: colors.surface,
                            borderColor: colors.primary
                          }}
                          onClick={() => {
                            // Barcode scanner - for web we'll use a placeholder
                            showToast({ type: 'warning', message: 'Escáner de código de barras próximamente disponible en web' });
                          }}
                        >
                          <Search size={20} style={{ color: colors.primary }} />
                        </button>
                      </div>
                    </div>

                    <div className="mb-4">
                      <label 
                        className="block text-sm font-medium mb-2"
                        style={{ color: colors.outline }}
                      >
                        Categoría
                      </label>
                      <input
                        type="text"
                        className="w-full rounded-lg px-4 py-3 md:px-4 md:py-3 border focus:outline-none focus:ring-2"
                        style={{ 
                          backgroundColor: colors.background, 
                          color: colors.onSurface, 
                          borderColor: colors.outlineVariant,
                          fontFamily: 'Inter, sans-serif'
                        }}
                        placeholder="Buscar por categoría..."
                        value={filters.categoria}
                        onChange={(e) => setFilters(prev => ({ ...prev, categoria: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                      />
                    </div>

                    <div className="mb-4">
                      <label 
                        className="block text-sm font-medium mb-2"
                        style={{ color: colors.outline }}
                      >
                        Estado
                      </label>
                      <div className="flex gap-2">
                        <button
                          className="flex-1 rounded-lg px-4 py-2 border transition-colors font-medium h-10"
                          style={{ 
                            backgroundColor: filters.esvendible === '' ? '#9E9E9E' : '#E0E0E0',
                            color: filters.esvendible === '' ? '#fff' : '#9E9E9E',
                            borderColor: colors.outlineVariant
                          }}
                          onClick={() => setFilters(prev => ({ ...prev, esvendible: '' }))}
                        >
                          Todos
                        </button>
                        <button
                          className="flex-1 rounded-lg px-4 py-2 border transition-colors font-medium h-10"
                          style={{ 
                            backgroundColor: filters.esvendible === 'true' ? '#4CAF50' : '#E0E0E0',
                            color: filters.esvendible === 'true' ? '#fff' : '#9E9E9E',
                            borderColor: colors.outlineVariant
                          }}
                          onClick={() => setFilters(prev => ({ ...prev, esvendible: 'true' }))}
                        >
                          Vendible
                        </button>
                        <button
                          className="flex-1 rounded-lg px-4 py-2 border transition-colors font-medium h-10"
                          style={{ 
                            backgroundColor: filters.esvendible === 'false' ? '#F44336' : '#E0E0E0',
                            color: filters.esvendible === 'false' ? '#fff' : '#9E9E9E',
                            borderColor: colors.outlineVariant
                          }}
                          onClick={() => setFilters(prev => ({ ...prev, esvendible: 'false' }))}
                        >
                          No vendible
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div>
                        <label 
                          className="block text-sm font-medium mb-2"
                          style={{ color: colors.outline }}
                        >
                          Cantidad Mín
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                          style={{ 
                            backgroundColor: colors.background, 
                            color: colors.onSurface, 
                            borderColor: colors.outlineVariant,
                            fontFamily: 'Inter, sans-serif'
                          }}
                          placeholder="0"
                          value={filters.cantidad_min}
                          onChange={(e) => setFilters(prev => ({ ...prev, cantidad_min: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label 
                          className="block text-sm font-medium mb-2"
                          style={{ color: colors.outline }}
                        >
                          Cantidad Máx
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                          style={{ 
                            backgroundColor: colors.background, 
                            color: colors.onSurface, 
                            borderColor: colors.outlineVariant,
                            fontFamily: 'Inter, sans-serif'
                          }}
                          placeholder="0"
                          value={filters.cantidad_max}
                          onChange={(e) => setFilters(prev => ({ ...prev, cantidad_max: e.target.value }))}
                        />
                      </div>
                    </div>

                  </>
                )}

                <div className="flex gap-3">
                  <button
                    className="flex-1 rounded-lg px-4 py-3 md:px-4 md:py-3 flex items-center justify-center gap-2 border-2 transition-colors hover:opacity-80"
                    style={{ 
                      backgroundColor: colors.surface, 
                      borderColor: colors.outlineVariant,
                      color: colors.onSurface
                    }}
                    onClick={handleClearFilters}
                  >
                    <RefreshCw size={18} />
                    <span>Limpiar</span>
                  </button>
                  <button
                    className="flex-1 rounded-lg px-4 py-3 md:px-4 md:py-3 flex items-center justify-center gap-2 transition-colors hover:opacity-80 disabled:opacity-50"
                    style={{ backgroundColor: colors.primary, color: '#fff' }}
                    onClick={handleSearch}
                    disabled={isSearching}
                  >
                    {isSearching ? (
                      <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: '#fff', borderTopColor: 'transparent' }} />
                    ) : (
                      <>
                        <Search size={18} />
                        <span>Buscar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 mb-6">
                {isAdmin && (
                  <button
                    className="flex-1 rounded-xl px-4 py-3 md:px-4 md:py-3 flex items-center justify-center gap-2 transition-colors hover:opacity-90"
                    style={{ backgroundColor: colors.primary, color: '#fff' }}
                    onClick={handleAdd}
                  >
                    <Plus size={20} />
                    <span className="font-medium">Agregar Producto</span>
                  </button>
                )}
                <button
                  className="flex-1 rounded-xl px-4 py-3 md:px-4 md:py-3 flex items-center justify-center gap-2 transition-colors hover:opacity-90"
                  style={{ backgroundColor: colors.primary, color: '#fff' }}
                  onClick={() => setShowExportModal(true)}
                >
                  <Download size={20} />
                  <span className="font-medium">Exportar Datos</span>
                </button>
              </div>
            </>
          )}

          {/* Productos List */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-12 h-12 border-4 border-t-4 rounded-full animate-spin mb-4" style={{ borderRightColor: colors.primary, borderBottomColor: colors.primary, borderLeftColor: colors.primary, borderTopColor: 'transparent' }} />
              <p style={{ color: colors.outline }}>Cargando productos...</p>
            </div>
          ) : error ? (
            <div 
              className="rounded-2xl p-8 flex flex-col items-center justify-center text-center"
              style={{ backgroundColor: colors.surface }}
            >
              <AlertCircle size={40} style={{ color: colors.error, marginBottom: 16 }} />
              <p style={{ color: colors.onSurface, marginBottom: 16 }}>{error}</p>
              <button
                className="rounded-lg px-6 py-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.primary, color: '#fff' }}
                onClick={() => fetchProductos(null)}
              >
                Reintentar
              </button>
            </div>
          ) : productos.length === 0 ? (
            <div 
              className="rounded-2xl p-8 flex flex-col items-center justify-center text-center"
              style={{ backgroundColor: colors.surface }}
            >
              <AlertCircle size={60} style={{ color: colors.outline, marginBottom: 16 }} />
              <p style={{ color: colors.outline }}>No se encontraron productos</p>
            </div>
          ) : (
            <>
              {viewMode === 'card' ? (
                productos.map((producto, index) => {
                  const totalQuantity = calculateTotalQuantity(producto);
                  const productImage = producto.producto?.imagen;
                  const fullImageUrl = productImage && apiBaseUrl ? `${apiBaseUrl}${productImage}` : null;
                  
                  return (
                    <div
                      key={producto.id_servicio || index}
                      className="rounded-xl p-4 shadow-lg cursor-pointer transition-transform hover:scale-[1.02] mb-3"
                      style={{ backgroundColor: colors.surface }}
                      onClick={() => handleProductoPress(producto)}
                    >
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          {/* Product Image */}
                          <div 
                            className="w-12 h-12 rounded-full flex-shrink-0 overflow-hidden cursor-pointer"
                            style={{ backgroundColor: colors.surfaceVariant }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (fullImageUrl) {
                                setSelectedImageUri(fullImageUrl);
                                setShowImageModal(true);
                              }
                            }}
                          >
                            {fullImageUrl ? (
                              <img 
                                src={fullImageUrl} 
                                alt={producto.nombre}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  console.log('Error loading image for product:', producto.nombre, 'URL:', fullImageUrl);
                                  e.currentTarget.style.display = 'none';
                                  e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                }}
                              />
                            ) : null}
                            <div className={`w-full h-full flex items-center justify-center ${fullImageUrl ? 'hidden' : ''}`}>
                              <Box size={24} style={{ color: colors.outline }} />
                            </div>
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center mb-1">
                              <h3 
                                className="font-semibold text-base truncate mr-2"
                                style={{ 
                                  color: colors.onSurface,
                                  fontFamily: 'Hanken Grotesk, sans-serif'
                                }}
                              >
                                {wrapTextByWords(producto.nombre, 15)}
                              </h3>
                              <span 
                                className="px-3 py-1 rounded-full text-xs font-semibold flex-shrink-0"
                                style={{ 
                                  backgroundColor: producto.esvendible ? '#E8F5E9' : '#FFEBEE',
                                  color: producto.esvendible ? '#2E7D32' : '#C62828',
                                  fontFamily: 'Inter, sans-serif'
                                }}
                              >
                                {producto.esvendible ? 'Vendible' : 'No vendible'}
                              </span>
                            </div>
                            <p className="text-sm" style={{ color: colors.outline, fontFamily: 'Inter, sans-serif' }}>
                              Categoría: {producto.categoria}
                            </p>
                            {filters.id_tienda && (
                              <>
                                <p className="text-sm" style={{ color: colors.primary, fontFamily: 'Inter, sans-serif' }}>
                                  Precio CUP: ${parseFloat(getProductPrice(producto)).toFixed(2)}
                                </p>
                                <p className="text-sm" style={{ color: colors.primary, fontFamily: 'Inter, sans-serif' }}>
                                  Precio USD: ${parseFloat(getProductPriceUSD(producto)).toFixed(2)}
                                </p>
                              </>
                            )}
                            <p className="text-sm font-semibold" style={{ color: colors.primary, fontFamily: 'Inter, sans-serif' }}>
                              Cantidad: {parseFloat(totalQuantity).toFixed(2)}
                            </p>
                          </div>
                        </div>
                        {canEdit && (
                          <div className="flex gap-2 ml-3">
                            <button
                              className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors hover:opacity-80"
                              style={{ backgroundColor: isDarkMode ? colors.primaryContainer : '#E3F2FD' }}
                              onClick={(e) => handleEdit(producto, e)}
                            >
                              <Edit size={22} style={{ color: colors.primary }} />
                          </button>
                          <button
                            className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors hover:opacity-80"
                            style={{ backgroundColor: isDarkMode ? colors.errorContainer : '#FFEBEE' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(producto);
                            }}
                          >
                            <Trash2 size={22} style={{ color: colors.error }} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  );
                })
              ) : (
                <div className="overflow-x-auto rounded-2xl shadow-lg">
                  <table className="w-full" style={{ backgroundColor: colors.surface }}>
                    <thead>
                      <tr style={{ backgroundColor: colors.primary }}>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '200px' }}>Nombre</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '120px' }}>Categoría</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '80px' }}>Estado</th>
                        {filters.id_tienda && (
                          <>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '100px' }}>Precio CUP</th>
                            <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '100px' }}>Precio USD</th>
                          </>
                        )}
                        <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '100px' }}>Cantidad</th>
                        {canEdit && (
                          <th className="px-4 py-3 text-left text-sm font-semibold text-white" style={{ width: '100px' }}>Acciones</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {productos.map((producto, index) => {
                        const totalQuantity = calculateTotalQuantity(producto);
                        return (
                          <tr
                            key={producto.id_servicio || index}
                            className="cursor-pointer hover:bg-black/5 transition-colors"
                            style={{ backgroundColor: index % 2 === 0 ? colors.surface : colors.surfaceVariant }}
                            onClick={() => handleProductoPress(producto)}
                          >
                            <td className="px-4 py-3 text-sm" style={{ color: colors.onSurface }}>
                              {producto.nombre}
                            </td>
                            <td className="px-4 py-3 text-sm" style={{ color: colors.onSurface }}>
                              {producto.categoria || 'N/A'}
                            </td>
                            <td className="px-4 py-3 text-sm font-medium" style={{ color: producto.esvendible ? '#4CAF50' : '#F44336' }}>
                              {producto.esvendible ? 'Vendible' : 'No vendible'}
                            </td>
                            {filters.id_tienda && (
                              <>
                                <td className="px-4 py-3 text-sm" style={{ color: colors.onSurface }}>
                                  ${parseFloat(getProductPrice(producto)).toFixed(2)}
                                </td>
                                <td className="px-4 py-3 text-sm" style={{ color: colors.onSurface }}>
                                  ${parseFloat(getProductPriceUSD(producto)).toFixed(2)}
                                </td>
                              </>
                            )}
                            <td className="px-4 py-3 text-sm" style={{ color: colors.onSurface }}>
                              {parseFloat(totalQuantity).toFixed(2)}
                            </td>
                            {canEdit && (
                              <td className="px-4 py-3">
                                <div className="flex gap-2">
                                  <button
                                    className="p-2 rounded-lg transition-colors hover:opacity-80"
                                    style={{ backgroundColor: isDarkMode ? colors.primaryContainer : '#E3F2FD' }}
                                    onClick={(e) => handleEdit(producto, e)}
                                  >
                                    <Edit size={18} style={{ color: colors.primary }} />
                                  </button>
                                  <button
                                    className="p-2 rounded-lg transition-colors hover:opacity-80"
                                    style={{ backgroundColor: isDarkMode ? colors.errorContainer : '#FFEBEE' }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDelete(producto);
                                    }}
                                  >
                                    <Trash2 size={18} style={{ color: colors.error }} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6">
                  <button
                    className="p-2 rounded-lg transition-colors hover:opacity-80 disabled:opacity-50"
                    style={{ backgroundColor: colors.surface, color: colors.onSurface }}
                    onClick={handlePrevPage}
                    disabled={pagination.currentPage === 1}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <span style={{ color: colors.onSurface }}>
                    Página {pagination.currentPage} de {pagination.totalPages}
                  </span>
                  <button
                    className="p-2 rounded-lg transition-colors hover:opacity-80 disabled:opacity-50"
                    style={{ backgroundColor: colors.surface, color: colors.onSurface }}
                    onClick={handleNextPage}
                    disabled={pagination.currentPage === pagination.totalPages}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              )}

              {/* Total Count */}
              <div className="text-center mt-4">
                <span style={{ color: colors.outline, fontSize: '14px' }}>
                  Total: {pagination.totalItems} productos
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tienda Info Modal */}
      {showTiendaInfoModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="rounded-2xl p-6 max-w-md w-full shadow-2xl"
            style={{ backgroundColor: colors.surface }}
          >
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle size={28} style={{ color: colors.primary }} />
              <h2 
                className="text-xl font-bold"
                style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
              >
                Información de Tienda
              </h2>
            </div>
            <p 
              className="text-sm mb-6"
              style={{ 
                color: colors.onSurface, 
                fontFamily: 'Inter, sans-serif',
                lineHeight: '1.5'
              }}
            >
              Cuando seleccionas una tienda específica, la cantidad mostrada será la existencia en esa tienda. Si no seleccionas ninguna tienda, se mostrará la sumatoria de todas las existencias en todas las tiendas.
            </p>
            <button
              className="w-full rounded-lg px-4 py-3 transition-colors hover:opacity-90"
              style={{ backgroundColor: colors.primary, color: '#fff' }}
              onClick={() => setShowTiendaInfoModal(false)}
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="rounded-2xl p-6 max-w-md w-full shadow-2xl relative"
            style={{ backgroundColor: colors.surface }}
          >
            <button
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/5 transition-colors"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              onClick={() => setShowExportModal(false)}
            >
              <X size={24} style={{ color: colors.outline }} />
            </button>
            <h2 
              className="text-xl font-bold mb-4"
              style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
            >
              Exportar Datos
            </h2>
            <div className="space-y-3">
              <button
                className="w-full rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.surfaceVariant, color: colors.onSurface }}
                onClick={() => {
                  setShowExportModal(false);
                  setShowInventoryOptionsModal(true);
                }}
              >
                <Box size={20} style={{ color: colors.primary }} />
                <span>Exportar Inventario</span>
              </button>
              <button
                className="w-full rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.surfaceVariant, color: colors.onSurface }}
                onClick={() => {
                  setShowExportModal(false);
                  setShowCodesOptionsModal(true);
                }}
              >
                <QrCode size={20} style={{ color: colors.primary }} />
                <span>Exportar Códigos</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Options Modal */}
      {showInventoryOptionsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="rounded-2xl p-6 max-w-md w-full shadow-2xl relative"
            style={{ backgroundColor: colors.surface }}
          >
            <button
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/5 transition-colors"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              onClick={() => setShowInventoryOptionsModal(false)}
            >
              <X size={24} style={{ color: colors.outline }} />
            </button>
            <h2 
              className="text-xl font-bold mb-4"
              style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
            >
              Exportar Inventario
            </h2>
            <div className="space-y-3">
              <button
                className="w-full rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.surfaceVariant, color: colors.onSurface }}
                onClick={() => {
                  setShowInventoryOptionsModal(false);
                  setExportType('inventory_excel');
                  setShowFieldSelectionModal(true);
                }}
              >
                <FileText size={20} style={{ color: colors.primary }} />
                <span>Inventario en Excel</span>
              </button>
              <button
                className="w-full rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.surfaceVariant, color: colors.onSurface }}
                onClick={() => {
                  setShowInventoryOptionsModal(false);
                  setExportType('inventory_pdf');
                  setShowFieldSelectionModal(true);
                }}
              >
                <FileText size={20} style={{ color: colors.primary }} />
                <span>Inventario en PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Codes Options Modal */}
      {showCodesOptionsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="rounded-2xl p-6 max-w-md w-full shadow-2xl relative"
            style={{ backgroundColor: colors.surface }}
          >
            <button
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/5 transition-colors"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              onClick={() => setShowCodesOptionsModal(false)}
            >
              <X size={24} style={{ color: colors.outline }} />
            </button>
            <h2 
              className="text-xl font-bold mb-4"
              style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
            >
              Exportar Códigos
            </h2>
            <div className="space-y-3">
              <button
                className="w-full rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.surfaceVariant, color: colors.onSurface }}
                onClick={() => {
                  setShowCodesOptionsModal(false);
                  setExportType('barcode');
                  setSelectedFields(prev => ({ ...prev, codigo_qr_barra: true }));
                  setShowFieldSelectionModal(true);
                }}
              >
                <Barcode size={20} style={{ color: colors.primary }} />
                <span>Código de Barra</span>
              </button>
              <button
                className="w-full rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:opacity-90"
                style={{ backgroundColor: colors.surfaceVariant, color: colors.onSurface }}
                onClick={() => {
                  setShowCodesOptionsModal(false);
                  setExportType('qr');
                  setSelectedFields(prev => ({ ...prev, codigo_qr_barra: true }));
                  setShowFieldSelectionModal(true);
                }}
              >
                <QrCode size={20} style={{ color: colors.primary }} />
                <span>Código QR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Field Selection Modal */}
      {showFieldSelectionModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="rounded-2xl p-6 max-w-md w-full shadow-2xl max-h-[80vh] overflow-y-auto relative"
            style={{ backgroundColor: colors.surface }}
          >
            <button
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/5 transition-colors"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              onClick={() => setShowFieldSelectionModal(false)}
            >
              <X size={24} style={{ color: colors.outline }} />
            </button>
            <h2 
              className="text-xl font-bold mb-4"
              style={{ color: colors.onSurface, fontFamily: 'Hanken Grotesk, sans-serif' }}
            >
              Seleccionar Campos
            </h2>
            <div className="space-y-3 mb-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.nombre}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, nombre: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Nombre</span>
              </label>
              {(exportType === 'qr' || exportType === 'barcode') && (
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedFields.codigo_qr_barra}
                    onChange={(e) => setSelectedFields(prev => ({ ...prev, codigo_qr_barra: e.target.checked }))}
                    className="w-5 h-5"
                  />
                  <span style={{ color: colors.onSurface }}>Código QR/Barra</span>
                </label>
              )}
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.categoria}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, categoria: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Categoría</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.sufijo}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, sufijo: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Sufijo</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.codigo}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, codigo: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Códigos</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.precio_cup}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, precio_cup: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Precio CUP</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.precio_usd}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, precio_usd: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Precio USD</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.costo_cup}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, costo_cup: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Costo CUP</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.costo_usd}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, costo_usd: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Costo USD</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.nota}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, nota: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Nota</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedFields.cantidad}
                  onChange={(e) => setSelectedFields(prev => ({ ...prev, cantidad: e.target.checked }))}
                  className="w-5 h-5"
                />
                <span style={{ color: colors.onSurface }}>Cantidad</span>
              </label>
            </div>
            <button
              className="w-full rounded-lg px-4 py-3 transition-colors hover:opacity-90"
              style={{ backgroundColor: colors.primary, color: '#fff' }}
              onClick={handleFieldSelectionConfirm}
            >
              Generar Exportación
            </button>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {showImageModal && selectedImageUri && (
        <div 
          className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4"
          onClick={() => setShowImageModal(false)}
        >
          <div 
            className="relative w-full max-w-4xl max-h-[90vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:opacity-80 z-10"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)' }}
              onClick={() => setShowImageModal(false)}
            >
              <X size={24} color="#fff" />
            </button>
            <img
              src={selectedImageUri}
              alt="Product Image"
              className="max-w-full max-h-[90vh] object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
