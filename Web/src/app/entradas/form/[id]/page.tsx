'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams, useParams } from 'next/navigation';
import { useTheme } from '../../../../context/ThemeContext';
import { useAuth } from '../../../../context/AuthContext';
import { useToast } from '../../../../hooks/useToast';
import { Header } from '../../../../components/layout/Header';
import { SidebarNavigation } from '../../../../components/layout/SidebarNavigation';
import { Toast } from '../../../../components/common/Toast';
import { useResponsive } from '../../../../hooks/useResponsive';
import { getTiendas } from '../../../../services/tiendaService';
import { getProductos, getProductoById, updateProducto } from '../../../../services/productoService';
import { getServicios } from '../../../../services/servicioService';
import { createEntrada, updateEntrada, getEntradaById, createEntradaConFabricacion, updateEntradaConFabricacion } from '../../../../services/entradaService';
import { 
  ArrowLeft,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Search,
  Info,
  TrendingUp,
  Calendar,
  Edit
} from 'lucide-react';

export default function EntradaFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams();
  const { colors, isDark } = useTheme();
  const { token, user } = useAuth();
  const { toast, showToast, hideToast } = useToast();
  const { isMobile, isTablet, isDesktop } = useResponsive();
  const sidebarNavRef = useRef<any>(null);
  
  const mode = searchParams.get('mode') || 'edit';
  const entradaId = params.id as string;
  const productoId = searchParams.get('productoId');
  const tiendaId = searchParams.get('tiendaId');
  
  const isViewMode = mode === 'view';
  const isEditMode = mode === 'edit';
  const isAddMode = mode === 'add';
  const isReadOnly = isViewMode;
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [tiendas, setTiendas] = useState<any[]>([]);
  const [showTiendaDropdown, setShowTiendaDropdown] = useState(false);
  const [tiendaSearchText, setTiendaSearchText] = useState('');
  const [showProductoDropdown, setShowProductoDropdown] = useState(false);
  const [productoSearchText, setProductoSearchText] = useState('');
  const [productos, setProductos] = useState<any[]>([]);
  const [productoSearchResults, setProductoSearchResults] = useState<any[]>([]);
  const [isSearchingProductos, setIsSearchingProductos] = useState(false);
  const [justSelectedProducto, setJustSelectedProducto] = useState(false);
  const [isMultipleMode, setIsMultipleMode] = useState(false);
  const [multipleEntradas, setMultipleEntradas] = useState<any[]>([]);
  const [multipleProductoSearchResults, setMultipleProductoSearchResults] = useState<Record<number, any[]>>({});
  const [multipleShowProductoDropdown, setMultipleShowProductoDropdown] = useState<Record<number, boolean>>({});
  const [multipleIsSearchingProductos, setMultipleIsSearchingProductos] = useState<Record<number, boolean>>({});
  const [multipleJustSelectedProducto, setMultipleJustSelectedProducto] = useState<Record<number, boolean>>({});
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showFechaEntradaPicker, setShowFechaEntradaPicker] = useState(false);
  const [multipleShowDatePicker, setMultipleShowDatePicker] = useState<Record<number, boolean>>({});
  const [multipleShowFechaEntradaPicker, setMultipleShowFechaEntradaPicker] = useState<Record<number, boolean>>({});
  const [showCostSuggestionModal, setShowCostSuggestionModal] = useState(false);
  const [suggestedCosts, setSuggestedCosts] = useState(null);
  const [currentCosts, setCurrentCosts] = useState(null);
  const [isMultipleCostSuggestion, setIsMultipleCostSuggestion] = useState(false);
  const [multipleSuggestedCosts, setMultipleSuggestedCosts] = useState([]);
  const [multipleCurrentCosts, setMultipleCurrentCosts] = useState([]);
  const [hasManuallyModifiedCostos, setHasManuallyModifiedCostos] = useState(false);
  const [config, setConfig] = useState({ applyWeightedAverageCost: false });
  
  // Estados para modo fabricación
  const [isFabricacionMode, setIsFabricacionMode] = useState(false);
  const [fabricaciones, setFabricaciones] = useState<any[]>([]);
  const [fabricacionProductoSearchResults, setFabricacionProductoSearchResults] = useState<Record<number, any[]>>({});
  const [fabricacionShowProductoDropdown, setFabricacionShowProductoDropdown] = useState<Record<number, boolean>>({});
  const [fabricacionIsSearchingProductos, setFabricacionIsSearchingProductos] = useState<Record<number, boolean>>({});
  const [fabricacionJustSelectedProducto, setFabricacionJustSelectedProducto] = useState<Record<number, boolean>>({});
  const [showFabricacionCostModal, setShowFabricacionCostModal] = useState(false);
  const [fabricacionCostOption, setFabricacionCostOption] = useState<string | null>(null);
  const [fabricacionManualCostCup, setFabricacionManualCostCup] = useState('');
  const [fabricacionManualCostUsd, setFabricacionManualCostUsd] = useState('');
  const [modifyProductPrice, setModifyProductPrice] = useState(false);
  
  // Estado para guardar la entrada completa (incluyendo cantidad_restante)
  const [entrada, setEntrada] = useState<any>(null);
  
  // Gun scanner states
  const gunScannerInputRef = useRef<HTMLInputElement>(null);
  const [gunScannerInput, setGunScannerInput] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [lastScannedTimestamp, setLastScannedTimestamp] = useState<number | null>(null);
  const [isUserInteracting, setIsUserInteracting] = useState(false);
  
  // Ref to prevent auto-add during product selection
  const isSelectingProductRef = useRef(false);
  
  // Ref to track previous search texts to prevent unnecessary effect triggers
  const prevSearchTextsRef = useRef<Record<number, string>>({});
  
  // Ref to track scroll position before adding new entrada
  const scrollPositionRef = useRef(0);
  
  // Ref to track the element that was clicked
  const clickedElementRef = useRef<HTMLElement | null>(null);
  
  // Refs for multiple producto inputs
  const multipleProductoInputRefs = useRef<Record<number, HTMLInputElement>>({});
  
  // Refs for multiple entrada containers
  const multipleEntradaContainerRefs = useRef<Record<number, HTMLDivElement>>({});
  
  // Ref to track scroll position when dropdown opens
  const dropdownScrollPositionRef = useRef<Record<number, number>>({});
  
  // Estados para formateo de precios/costos
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  
  // Funciones de formateo
  const formatTo2Decimals = (value: number | null | string): string => {
    if (value === null || value === '' || value === undefined) return '';
    return parseFloat(String(value)).toFixed(2);
  };
  
  const formatTo5Decimals = (value: number | null | string): string => {
    if (value === null || value === '' || value === undefined) return '';
    return parseFloat(String(value)).toFixed(5);
  };

  const getFormattedValue = (value: number | null | string, fieldName: string): string => {
    if (focusedField === fieldName) {
      return inputValues[fieldName] || formatTo5Decimals(value);
    }
    return formatTo2Decimals(value);
  };

  // Handler para validar input numérico (solo permite números y punto decimal)
  const handleNumericInput = (value: string): string => {
    const numericValue = value.replace(/[^0-9.]/g, '');
    const parts = numericValue.split('.');
    return parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : numericValue;
  };

  const handleFieldFocus = (fieldName: string, currentValue: string | null) => {
    setFocusedField(fieldName);
    setInputValues(prev => ({ ...prev, [fieldName]: currentValue || '' }));
  };

  const handleFieldBlur = (fieldName: string) => {
    setFocusedField(null);
    setInputValues(prev => ({ ...prev, [fieldName]: '' }));
  };

  const getCantidadStatus = () => {
    if (!entrada) return null;
    const cantidadTotal = parseFloat(entrada.cantidad_entrada) || 0;
    const cantidadActual = parseFloat(entrada.cantidad_restante) || 0;
    
    if (cantidadActual === cantidadTotal) {
      return { color: '#4CAF50', bgColor: isDarkMode ? 'rgba(76, 175, 80, 0.2)' : '#E8F5E9', borderColor: '#4CAF50' };
    } else if (cantidadActual === 0) {
      return { color: '#F44336', bgColor: isDarkMode ? 'rgba(244, 67, 54, 0.2)' : '#FFEBEE', borderColor: '#F44336' };
    } else {
      return { color: '#FF9800', bgColor: isDarkMode ? 'rgba(255, 152, 0, 0.2)' : '#FFF3E0', borderColor: '#FF9800' };
    }
  };
  
  const [formData, setFormData] = useState<{
    id_servicio_tienda: number | null;
    cantidad_entrada: string;
    costo_usd: string;
    costo_cup: string;
    precio_usd: string;
    precio_cup: string;
    fecha_vencimiento: string;
    nombre_proveedor: string;
    fecha: string;
    producto: any;
    tienda: any;
  }>({
    id_servicio_tienda: null,
    cantidad_entrada: '',
    costo_usd: '',
    costo_cup: '',
    precio_usd: '',
    precio_cup: '',
    fecha_vencimiento: '',
    nombre_proveedor: '',
    fecha: new Date().toISOString().split('T')[0],
    producto: null,
    tienda: null,
  });

  const isDarkMode = typeof isDark === 'boolean' ? isDark : isDark === 'true';
  const isAdmin = user?.rol === 'Administrador';

  const userRole = user?.rol?.toLowerCase();
  const canViewAllEntradas = isAdmin || 
    (userRole === 'dependiente') || 
    (userRole === 'almacenero') || 
    (userRole === 'económico');

  const handleMenuPress = () => {
    if (sidebarNavRef.current) {
      sidebarNavRef.current.openSidebar();
    }
  };

  useEffect(() => {
    fetchTiendas();
    fetchConfig();
  }, []);

  useEffect(() => {
    if (entradaId && (isEditMode || isViewMode)) {
      fetchEntrada();
    }
  }, [entradaId, isEditMode, isViewMode]);

  useEffect(() => {
    if (productoId && isAddMode) {
      fetchProductoAndPreselect(productoId);
    }
  }, [productoId, isAddMode]);

  // Effect for handling product search in multiple mode
  useEffect(() => {
    console.log('[useEffect search] Triggered');
    const timeouts: Record<number, NodeJS.Timeout> = {};
    
    multipleEntradas.forEach((entrada: any) => {
      // Check if search text actually changed for this entrada
      const prevSearchText = prevSearchTextsRef.current[entrada.id];
      const searchTextChanged = prevSearchText !== entrada.productoSearchText;
      
      // Only process if search text changed
      if (!searchTextChanged) {
        return;
      }
      
      // Update ref
      prevSearchTextsRef.current[entrada.id] = entrada.productoSearchText;
      
      // Clear existing timeout for this entrada
      if (timeouts[entrada.id]) {
        clearTimeout(timeouts[entrada.id]);
      }
      
      // Check if we should search
      const isMatchingSelectedProduct = multipleJustSelectedProducto[entrada.id] && 
        entrada.producto?.nombre?.toLowerCase() === entrada.productoSearchText?.toLowerCase();
      
      if (entrada.productoSearchText && entrada.productoSearchText.length >= 2 && !isMatchingSelectedProduct) {
        timeouts[entrada.id] = setTimeout(() => {
          handleMultipleProductoSearch(entrada.id, entrada.productoSearchText);
          setMultipleShowProductoDropdown(prev => ({ ...prev, [entrada.id]: true }));
        }, 500);
      } else {
        setMultipleProductoSearchResults(prev => ({ ...prev, [entrada.id]: [] }));
        setMultipleShowProductoDropdown(prev => ({ ...prev, [entrada.id]: false }));
      }
    });
    
    // Cleanup function
    return () => {
      Object.values(timeouts).forEach(timeout => clearTimeout(timeout));
    };
  }, [multipleEntradas.map(e => e.productoSearchText).join(','), multipleJustSelectedProducto]);

  const fetchConfig = async () => {
    try {
      // TODO: Implement config service call
      setConfig({ applyWeightedAverageCost: false });
    } catch (error) {
      console.error('Error fetching config:', error);
    }
  };

  const fetchTiendas = async () => {
    try {
      const data = await getTiendas({}, 1, 1000);
      let allTiendas = data.data?.filter((t: any) => t.activo === true) || [];
      
      if (user?.id_tienda && !canViewAllEntradas) {
        const userTienda = allTiendas.find((t: any) => t.id_tienda === user.id_tienda);
        setTiendas(userTienda ? [userTienda] : []);
      } else {
        setTiendas(allTiendas);
      }
    } catch (error) {
      console.error('Error fetching tiendas:', error);
    }
  };

  const fetchEntrada = async () => {
    try {
      setIsLoading(true);
      if (!entradaId) return;
      const entrada = await getEntradaById(entradaId);
      
      const producto = entrada.servicioTienda?.servicio;
      const tienda = entrada.servicioTienda?.tienda;
      
      let precioCup = '';
      let precioUsd = '';
      let productoCompleto = producto;
      
      if (producto && tienda) {
        try {
          productoCompleto = await getProductoById(producto.id_servicio);
          const productoTienda = productoCompleto.tiendas_servicio?.find(
            (ts: any) => ts.id_tienda === tienda.id_tienda
          );
          if (productoTienda) {
            precioCup = productoTienda.precio_cup?.toString() || '';
            precioUsd = productoTienda.precio_usd?.toString() || '';
          }
        } catch (err) {
          console.error('Error fetching complete product:', err);
        }
      }
      
      setFormData({
        id_servicio_tienda: entrada.id_servicio_tienda,
        cantidad_entrada: entrada.cantidad_entrada.toString(),
        costo_usd: entrada.costo_usd.toString(),
        costo_cup: entrada.costo_cup.toString(),
        precio_usd: precioUsd,
        precio_cup: precioCup,
        fecha_vencimiento: entrada.fecha_vencimiento ? entrada.fecha_vencimiento.split('T')[0] : '',
        nombre_proveedor: entrada.nombre_proveedor || '',
        fecha: entrada.fecha ? entrada.fecha.split('T')[0] : new Date().toISOString().split('T')[0],
        producto: productoCompleto,
        tienda: tienda,
      });
      
      setEntrada(entrada);
      setProductoSearchText((producto?.nombre || '').trimEnd());
    } catch (error) {
      console.error('Error fetching entrada:', error);
      showToast({ type: 'error', message: 'Error al cargar datos de la entrada' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProductoAndPreselect = async (productoId: string) => {
    try {
      const producto = await getProductoById(productoId);
      
      let costoCup = '';
      let costoUsd = '';
      
      if (formData.tienda && formData.tienda.id_tienda) {
        const tiendaServicio = producto.tiendas_servicio?.find(
          (ts: any) => ts.id_tienda === formData.tienda.id_tienda
        );
        costoCup = tiendaServicio?.costo_cup?.toString() || '';
        costoUsd = tiendaServicio?.costo_usd?.toString() || '';
      }
      
      if (!costoCup && !costoUsd) {
        const firstTiendaServicio = producto.tiendas_servicio?.[0];
        costoCup = firstTiendaServicio?.costo_cup?.toString() || '';
        costoUsd = firstTiendaServicio?.costo_usd?.toString() || '';
      }
      
      setFormData(prev => ({
        ...prev,
        producto: producto,
        costo_cup: costoCup,
        costo_usd: costoUsd,
      }));
      
      setProductoSearchText((producto.nombre || '').trimEnd());
    } catch (error) {
      console.error('Error fetching producto:', error);
    }
  };

  const searchProductos = async (searchTerm: string) => {
    try {
      if (!searchTerm || searchTerm.length < 2) {
        setProductoSearchResults([]);
        return;
      }
      setIsSearchingProductos(true);
      const data = await getProductos({ nombre: searchTerm }, 1, 50);
      setProductoSearchResults(data.data || []);
    } catch (error) {
      console.error('Error searching productos:', error);
      setProductoSearchResults([]);
    } finally {
      setIsSearchingProductos(false);
    }
  };

  const handleMultipleProductoSearch = async (id: number, searchTerm: string) => {
    try {
      if (!searchTerm || searchTerm.length < 2) {
        setMultipleProductoSearchResults(prev => ({ ...prev, [id]: [] }));
        return;
      }
      setMultipleIsSearchingProductos(prev => ({ ...prev, [id]: true }));
      const data = await getProductos({ nombre: searchTerm }, 1, 50);
      setMultipleProductoSearchResults(prev => ({ ...prev, [id]: data.data || [] }));
    } catch (error) {
      console.error('Error searching productos:', error);
      setMultipleProductoSearchResults(prev => ({ ...prev, [id]: [] }));
    } finally {
      setMultipleIsSearchingProductos(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleMultipleProductoSelect = (id: number, producto: any) => {
    console.log('[handleMultipleProductoSelect] Selecting product:', id, producto.nombre);
    
    // Save the current entrada container ref
    const currentContainer = multipleEntradaContainerRefs.current[id];
    
    let costoCup = '';
    let costoUsd = '';
    
    if (formData.tienda) {
      const tiendaServicio = producto.tiendas_servicio?.find(
        (ts: any) => ts.id_tienda === formData.tienda.id_tienda
      );
      costoCup = tiendaServicio?.costo_cup?.toString() || '';
      costoUsd = tiendaServicio?.costo_usd?.toString() || '';
    } else {
      const firstTiendaServicio = producto.tiendas_servicio?.[0];
      costoCup = firstTiendaServicio?.costo_cup?.toString() || '';
      costoUsd = firstTiendaServicio?.costo_usd?.toString() || '';
    }
    
    console.log('[handleMultipleProductoSelect] Before updateMultipleEntrada calls');
    updateMultipleEntrada(id, 'producto', producto);
    updateMultipleEntrada(id, 'costo_cup', costoCup);
    updateMultipleEntrada(id, 'costo_usd', costoUsd);
    updateMultipleEntrada(id, 'productoSearchText', producto.nombre);
    setMultipleShowProductoDropdown(prev => ({ ...prev, [id]: false }));
    setMultipleProductoSearchResults(prev => ({ ...prev, [id]: [] }));
    setMultipleJustSelectedProducto(prev => ({ ...prev, [id]: true }));
    console.log('[handleMultipleProductoSelect] After state updates, checking auto-add');
    
    // Auto-generate new empty form if this is the last entry (same as APK)
    const lastIndex = multipleEntradas.length - 1;
    const currentEntryIndex = multipleEntradas.findIndex(e => e.id === id);
    console.log('[handleMultipleProductoSelect] lastIndex:', lastIndex, 'currentEntryIndex:', currentEntryIndex);
    if (currentEntryIndex === lastIndex) {
      console.log('[handleMultipleProductoSelect] Calling addNewEntrada');
      addNewEntrada();
      
      // Scroll to the current container after adding new entrada
      setTimeout(() => {
        if (currentContainer) {
          console.log('[handleMultipleProductoSelect] Scrolling to container');
          currentContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  };

  const handleTiendaSelect = (tienda: any) => {
    setFormData(prev => ({ ...prev, tienda }));
    setShowTiendaDropdown(false);
    setTiendaSearchText('');
    
    // If product is already selected, update costs based on new tienda
    if (formData.producto) {
      const tiendaServicio = formData.producto.tiendas_servicio?.find(
        (ts: any) => ts.id_tienda === tienda.id_tienda
      );
      if (tiendaServicio) {
        setFormData(prev => ({
          ...prev,
          tienda,
          id_servicio_tienda: tiendaServicio.id_servicio_tienda,
          costo_cup: tiendaServicio.costo_cup?.toString() || '',
          costo_usd: tiendaServicio.costo_usd?.toString() || '',
          precio_cup: tiendaServicio.precio_cup?.toString() || '',
          precio_usd: tiendaServicio.precio_usd?.toString() || '',
        }));
      }
    }
  };

  const handleProductoSelect = (producto: any) => {
    setProductoSearchText(producto.nombre);
    setJustSelectedProducto(true);
    setShowProductoDropdown(false);
    
    // Auto-fill costs and id_servicio_tienda when product is selected
    if (formData.tienda && formData.tienda.id_tienda) {
      const tiendaServicio = producto.tiendas_servicio?.find(
        (ts: any) => ts.id_tienda === formData.tienda.id_tienda
      );
      if (tiendaServicio) {
        setFormData(prev => ({
          ...prev,
          producto,
          id_servicio_tienda: tiendaServicio.id_servicio_tienda,
          costo_cup: tiendaServicio.costo_cup?.toString() || '',
          costo_usd: tiendaServicio.costo_usd?.toString() || '',
          precio_cup: tiendaServicio.precio_cup?.toString() || '',
          precio_usd: tiendaServicio.precio_usd?.toString() || '',
        }));
      } else {
        setFormData(prev => ({ ...prev, producto }));
      }
    } else {
      // Use first tienda's cost if no tienda selected
      const firstTiendaServicio = producto.tiendas_servicio?.[0];
      if (firstTiendaServicio) {
        setFormData(prev => ({
          ...prev,
          producto,
          id_servicio_tienda: firstTiendaServicio.id_servicio_tienda,
          costo_cup: firstTiendaServicio.costo_cup?.toString() || '',
          costo_usd: firstTiendaServicio.costo_usd?.toString() || '',
          precio_cup: firstTiendaServicio.precio_cup?.toString() || '',
          precio_usd: firstTiendaServicio.precio_usd?.toString() || '',
        }));
      } else {
        setFormData(prev => ({ ...prev, producto }));
      }
    }
  };

  const handleSave = async () => {
    // Validaciones para modo múltiple
    if (isMultipleMode) {
      setIsSaving(true);
      
      // Filter out empty entries (without product selected)
      const validEntradas = multipleEntradas.filter(e => e.producto !== null);
      
      if (validEntradas.length === 0) {
        showToast({ type: 'warning', message: 'Debe agregar al menos un producto' });
        setIsSaving(false);
        return;
      }
      
      // Validar cada entrada válida
      for (let i = 0; i < validEntradas.length; i++) {
        const entrada = validEntradas[i];
        if (!entrada.cantidad_entrada || parseFloat(entrada.cantidad_entrada) <= 0) {
          showToast({ type: 'warning', message: `La cantidad del producto ${i + 1} debe ser mayor que 0` });
          setIsSaving(false);
          return;
        }
        if (entrada.costo_usd !== '' && parseFloat(entrada.costo_usd) < 0) {
          showToast({ type: 'warning', message: `El costo USD del producto ${i + 1} debe ser mayor o igual a 0` });
          setIsSaving(false);
          return;
        }
        if (entrada.costo_cup !== '' && parseFloat(entrada.costo_cup) < 0) {
          showToast({ type: 'warning', message: `El costo CUP del producto ${i + 1} debe ser mayor o igual a 0` });
          setIsSaving(false);
          return;
        }
        
        // Validar fecha de vencimiento
        if (entrada.producto?.producto?.isVencible && !entrada.fecha_vencimiento) {
          showToast({ type: 'warning', message: `El producto ${i + 1} requiere fecha de vencimiento` });
          setIsSaving(false);
          return;
        }
      }
      
      // Guardar entradas múltiples
      try {
        for (const entrada of validEntradas) {
          // Get id_servicio_tienda from the product's tienda_servicio
          const productoTienda = entrada.producto?.tiendas_servicio?.find(
            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
          );
          const idServicioTienda = productoTienda?.id_servicio_tienda || entrada.producto?.tiendas_servicio?.[0]?.id_servicio_tienda;
          
          if (!idServicioTienda) {
            showToast({ type: 'error', message: `El producto ${entrada.producto?.nombre} no está disponible en la tienda seleccionada` });
            setIsSaving(false);
            return;
          }
          
          const entradaData = {
            id_servicio_tienda: idServicioTienda,
            cantidad_entrada: parseFloat(entrada.cantidad_entrada),
            costo_usd: parseFloat(entrada.costo_usd) || 0,
            costo_cup: parseFloat(entrada.costo_cup) || 0,
            precio_usd: parseFloat(entrada.precio_usd) || 0,
            precio_cup: parseFloat(entrada.precio_cup) || 0,
            fecha_vencimiento: entrada.fecha_vencimiento || null,
            nombre_proveedor: formData.nombre_proveedor || null,
            fecha: formData.fecha,
            id_usuario: user?.id_usuario,
          };
          
          await createEntrada(entradaData);
        }
        
        showToast({ type: 'success', message: 'Entradas creadas correctamente' });
        // Wait a moment for the toast to be visible before navigating
        setTimeout(() => {
          router.back();
        }, 500);
      } catch (error) {
        console.error('Error saving multiple entradas:', error);
        showToast({ type: 'error', message: 'Error al guardar las entradas' });
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Validaciones para modo fabricación
    if (isFabricacionMode) {
      if (!formData.producto) {
        showToast({ type: 'warning', message: 'Debe seleccionar el producto final' });
        return;
      }
      if (!formData.tienda) {
        showToast({ type: 'warning', message: 'Debe seleccionar una tienda' });
        return;
      }
      if (!formData.cantidad_entrada || parseFloat(formData.cantidad_entrada) <= 0) {
        showToast({ type: 'warning', message: 'La cantidad producida debe ser mayor que 0' });
        return;
      }
      
      // Validar fecha de vencimiento si el producto es vencible
      if (formData.producto?.producto?.isVencible && !formData.fecha_vencimiento) {
        showToast({ type: 'warning', message: 'El producto requiere fecha de vencimiento' });
        return;
      }

      // Validar que haya al menos un insumo
      const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
      if (validFabricaciones.length === 0) {
        showToast({ type: 'warning', message: 'Debe agregar al menos un insumo' });
        return;
      }

      // Validar cada insumo
      for (const fabricacion of validFabricaciones) {
        if (!fabricacion.cantidad_insumo || parseFloat(fabricacion.cantidad_insumo) <= 0) {
          showToast({ type: 'warning', message: 'Todos los insumos deben tener cantidad mayor que 0' });
          return;
        }
      }

      // Mostrar modal de costos de fabricación
      setShowFabricacionCostModal(true);
      return;
    }

    // Validaciones para modo simple/múltiple
    if (!formData.producto) {
      showToast({ type: 'warning', message: 'Debe seleccionar un producto' });
      return;
    }
    if (!formData.tienda) {
      showToast({ type: 'warning', message: 'Debe seleccionar una tienda' });
      return;
    }
    if (!formData.cantidad_entrada || parseFloat(formData.cantidad_entrada) <= 0) {
      showToast({ type: 'warning', message: 'La cantidad debe ser mayor que 0' });
      return;
    }
    
    // Validar fecha de vencimiento si el producto es vencible
    if (formData.producto?.producto?.isVencible && !formData.fecha_vencimiento) {
      showToast({ type: 'warning', message: 'El producto requiere fecha de vencimiento' });
      return;
    }

    setIsSaving(true);
    try {
      const entradaData = {
        id_servicio_tienda: formData.id_servicio_tienda,
        cantidad_entrada: parseFloat(formData.cantidad_entrada),
        costo_usd: parseFloat(formData.costo_usd) || 0,
        costo_cup: parseFloat(formData.costo_cup) || 0,
        precio_usd: parseFloat(formData.precio_usd) || 0,
        precio_cup: parseFloat(formData.precio_cup) || 0,
        fecha_vencimiento: formData.fecha_vencimiento || null,
        nombre_proveedor: formData.nombre_proveedor || null,
        fecha: formData.fecha,
        id_usuario: user?.id_usuario,
      };

      if (isEditMode && entradaId) {
        await updateEntrada(entradaId, entradaData);
        showToast({ type: 'success', message: 'Entrada actualizada correctamente' });
      } else {
        await createEntrada(entradaData);
        showToast({ type: 'success', message: 'Entrada creada correctamente' });
      }
      // Wait a moment for the toast to be visible before navigating
      setTimeout(() => {
        router.back();
      }, 500);
    } catch (error) {
      console.error('Error saving entrada:', error);
      showToast({ type: 'error', message: 'Error al guardar la entrada' });
    } finally {
      setIsSaving(false);
    }
  };

  const executeSaveFabricacion = async () => {
    setIsSaving(true);
    try {
      const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
      
      // Calcular costo total de insumos
      let costoTotalInsumosCup = 0;
      let costoTotalInsumosUsd = 0;
      
      validFabricaciones.forEach((f: any) => {
        costoTotalInsumosCup += (parseFloat(f.cantidad_insumo) || 0) * (parseFloat(f.costo_insumo_cup) || 0);
        costoTotalInsumosUsd += (parseFloat(f.cantidad_insumo) || 0) * (parseFloat(f.costo_insumo_usd) || 0);
      });

      const cantidadProducida = parseFloat(formData.cantidad_entrada) || 1;
      
      // Calcular costo por unidad según la opción seleccionada
      let costoPorUnidadCup = 0;
      let costoPorUnidadUsd = 0;

      if (modifyProductPrice) {
        if (fabricacionCostOption === 'formula') {
          // Fórmula de costo promedio ponderado
          const productoTiendaCosto = formData.producto?.tiendas_servicio?.find(
            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
          );
          const cantidadActual = parseFloat(productoTiendaCosto?.cantidad) || 0;
          const costoActualCup = parseFloat(productoTiendaCosto?.costo_cup) || 0;
          const costoActualUsd = parseFloat(productoTiendaCosto?.costo_usd) || 0;

          const cantidadTotal = cantidadActual + cantidadProducida;
          const costoTotalCup = (costoActualCup * cantidadActual) + costoTotalInsumosCup;
          const costoTotalUsd = (costoActualUsd * cantidadActual) + costoTotalInsumosUsd;

          costoPorUnidadCup = cantidadTotal > 0 ? costoTotalCup / cantidadTotal : costoTotalInsumosCup / cantidadProducida;
          costoPorUnidadUsd = cantidadTotal > 0 ? costoTotalUsd / cantidadTotal : costoTotalInsumosUsd / cantidadProducida;
        } else if (fabricacionCostOption === 'actual') {
          // Usar costo actual del producto
          const productoTiendaCosto = formData.producto?.tiendas_servicio?.find(
            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
          );
          costoPorUnidadCup = parseFloat(productoTiendaCosto?.costo_cup) || 0;
          costoPorUnidadUsd = parseFloat(productoTiendaCosto?.costo_usd) || 0;
        } else if (fabricacionCostOption === 'manual') {
          // Usar costo manual
          costoPorUnidadCup = parseFloat(fabricacionManualCostCup) || 0;
          costoPorUnidadUsd = parseFloat(fabricacionManualCostUsd) || 0;
        }
      } else {
        // No modificar precio, usar sumatoria de insumos
        costoPorUnidadCup = cantidadProducida > 0 ? costoTotalInsumosCup / cantidadProducida : 0;
        costoPorUnidadUsd = cantidadProducida > 0 ? costoTotalInsumosUsd / cantidadProducida : 0;
      }

      // Preparar datos de entrada
      const entradaData = {
        id_servicio_tienda: formData.id_servicio_tienda,
        cantidad_entrada: cantidadProducida,
        costo_usd: costoPorUnidadUsd,
        costo_cup: costoPorUnidadCup,
        precio_usd: 0, // Se calcula desde la relación producto-tienda
        precio_cup: 0,
        fecha_vencimiento: formData.fecha_vencimiento || null,
        nombre_proveedor: null, // No se usa en fabricación
        fecha: formData.fecha,
        id_usuario: user?.id_usuario,
      };

      // Preparar datos de fabricaciones
      const fabricacionesData = [];
      
      for (const f of validFabricaciones) {
        const insumoTienda = f.producto.tiendas_servicio?.find(
          (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
        );
        
        let id_servicio_tienda_insumo = insumoTienda?.id_servicio_tienda;

        // Si no existe relación, crearla
        if (!insumoTienda) {
          const productoActualizado = await getProductoById(f.producto.id_servicio);
          const nuevoProductoTienda = {
            id_tienda: formData.tienda?.id_tienda,
            precio_cup: 0,
            precio_usd: 0,
            costo_cup: parseFloat(f.costo_insumo_cup) || 0,
            costo_usd: parseFloat(f.costo_insumo_usd) || 0,
          };

          const productoTiendaList = [
            ...(productoActualizado.tiendas_servicio || []).map((ts: any) => ({
              id_tienda: ts.id_tienda,
              precio_cup: ts.precio_cup,
              precio_usd: ts.precio_usd,
              costo_cup: ts.costo_cup,
              costo_usd: ts.costo_usd,
              cantidad_alerta: ts.cantidad_alerta,
            })),
            nuevoProductoTienda
          ];
          
          await updateProducto(f.producto.id_servicio, {
            productoTiendaList: productoTiendaList,
          });

          const productoActualizado2 = await getProductoById(f.producto.id_servicio);
          const nuevoProductoTiendaCreado = productoActualizado2.tiendas_servicio?.find(
            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
          );
          id_servicio_tienda_insumo = nuevoProductoTiendaCreado?.id_servicio_tienda;

          if (!id_servicio_tienda_insumo) {
            throw new Error('Error al crear relación producto-tienda para insumo');
          }
        }

        fabricacionesData.push({
          id_servicio_tienda: id_servicio_tienda_insumo,
          cantidad_insumo: parseFloat(f.cantidad_insumo),
          costo_insumo_cup: parseFloat(f.costo_insumo_cup) || 0,
          costo_insumo_usd: parseFloat(f.costo_insumo_usd) || 0,
        });
      }

      // Guardar entrada con fabricaciones
      await createEntradaConFabricacion(entradaData, fabricacionesData);
      showToast({ type: 'success', message: 'Entrada de fabricación creada correctamente' });
      // Wait a moment for the toast to be visible before navigating
      setTimeout(() => {
        router.back();
      }, 500);
    } catch (error) {
      console.error('Error saving fabricacion:', error);
      showToast({ type: 'error', message: 'Error al guardar la entrada de fabricación' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDateChange = (date) => {
    if (date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      setFormData(prev => ({ ...prev, fecha_vencimiento: `${year}-${month}-${day}` }));
    }
    setShowDatePicker(false);
  };

  const handleFechaEntradaChange = (date) => {
    if (date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      setFormData(prev => ({ ...prev, fecha: `${year}-${month}-${day}` }));
    }
    setShowFechaEntradaPicker(false);
  };

  const addNewEntrada = () => {
    const newId = Date.now();
    setMultipleEntradas(prev => [
      ...prev,
      {
        id: newId,
        producto: null,
        productoSearchText: '',
        cantidad_entrada: '',
        costo_cup: '',
        costo_usd: '',
        precio_cup: '',
        precio_usd: '',
        fecha_vencimiento: '',
      }
    ]);
  };

  const removeEntrada = (id) => {
    setMultipleEntradas(prev => prev.filter(e => e.id !== id));
  };

  const updateMultipleEntrada = (id: number, field: string, value: any) => {
    console.log('[updateMultipleEntrada] id:', id, 'field:', field, 'value:', value);
    setMultipleEntradas(prev => prev.map(e => 
      e.id === id ? { ...e, [field]: value } : e
    ));
  };

  // Funciones para modo fabricación
  const addNewFabricacion = () => {
    const newId = Date.now();
    setFabricaciones(prev => [
      ...prev,
      {
        id: newId,
        producto: null,
        cantidad_insumo: '',
        costo_insumo_cup: '',
        costo_insumo_usd: '',
        productoSearchText: '',
        stock_actual: 0,
      }
    ]);
  };

  const removeFabricacion = (id: number) => {
    setFabricaciones(prev => prev.filter(f => f.id !== id));
  };

  const updateFabricacion = (id: number, field: string, value: any) => {
    setFabricaciones(prev => prev.map(f => 
      f.id === id ? { ...f, [field]: value } : f
    ));
  };

  const handleFabricacionProductoSearch = async (id: number, searchTerm: string) => {
    try {
      if (!searchTerm || searchTerm.length < 2) {
        setFabricacionProductoSearchResults(prev => ({ ...prev, [id]: [] }));
        return;
      }
      setFabricacionIsSearchingProductos(prev => ({ ...prev, [id]: true }));
      const data = await getProductos({ nombre: searchTerm }, 1, 50);
      setFabricacionProductoSearchResults(prev => ({ ...prev, [id]: data.data || [] }));
    } catch (error) {
      console.error('Error searching productos:', error);
      setFabricacionProductoSearchResults(prev => ({ ...prev, [id]: [] }));
    } finally {
      setFabricacionIsSearchingProductos(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleProductoSelectFabricacion = async (id: number, producto: any) => {
    let costoCup = '';
    let costoUsd = '';
    let stockActual = 0;

    if (formData.tienda) {
      const tiendaServicio = producto.tiendas_servicio?.find(
        (ts: any) => ts.id_tienda === formData.tienda.id_tienda
      );
      costoCup = tiendaServicio?.costo_cup?.toString() || '';
      costoUsd = tiendaServicio?.costo_usd?.toString() || '';
      stockActual = parseFloat(tiendaServicio?.cantidad || 0);
    } else {
      const firstTiendaServicio = producto.tiendas_servicio?.[0];
      costoCup = firstTiendaServicio?.costo_cup?.toString() || '';
      costoUsd = firstTiendaServicio?.costo_usd?.toString() || '';
      stockActual = parseFloat(firstTiendaServicio?.cantidad || 0);
    }

    updateFabricacion(id, 'producto', producto);
    updateFabricacion(id, 'costo_insumo_cup', costoCup);
    updateFabricacion(id, 'costo_insumo_usd', costoUsd);
    updateFabricacion(id, 'productoSearchText', producto.nombre);
    updateFabricacion(id, 'stock_actual', stockActual);

    setFabricacionShowProductoDropdown(prev => ({ ...prev, [id]: false }));
    setFabricacionProductoSearchResults(prev => ({ ...prev, [id]: [] }));
    setFabricacionJustSelectedProducto(prev => ({ ...prev, [id]: true }));
  };

  const getFabricacionFinancialInfo = () => {
    if (fabricaciones.length === 0) return null;

    const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
    if (validFabricaciones.length === 0) return null;

    let costoTotalCup = 0;
    let costoTotalUsd = 0;

    validFabricaciones.forEach((f: any) => {
      const cantidad = parseFloat(f.cantidad_insumo) || 0;
      const costoCup = parseFloat(f.costo_insumo_cup) || 0;
      const costoUsd = parseFloat(f.costo_insumo_usd) || 0;
      costoTotalCup += cantidad * costoCup;
      costoTotalUsd += cantidad * costoUsd;
    });

    const cantidadProducida = parseFloat(formData.cantidad_entrada) || 1;
    const costoPorUnidadCup = cantidadProducida > 0 ? costoTotalCup / cantidadProducida : 0;
    const costoPorUnidadUsd = cantidadProducida > 0 ? costoTotalUsd / cantidadProducida : 0;

    // Get selling price of the final product
    let precioVentaCup = 0;
    let precioVentaUsd = 0;

    if (formData.producto && formData.tienda) {
      const servicioTienda = formData.producto.tiendas_servicio?.find(
        (ts: any) => ts.id_tienda === formData.tienda.id_tienda
      );
      precioVentaCup = parseFloat(servicioTienda?.precio_cup) || 0;
      precioVentaUsd = parseFloat(servicioTienda?.precio_usd) || 0;
    }

    const precioVentaTotalCup = precioVentaCup * cantidadProducida;
    const precioVentaTotalUsd = precioVentaUsd * cantidadProducida;

    const gananciaCup = precioVentaTotalCup - costoTotalCup;
    const gananciaUsd = precioVentaTotalUsd - costoTotalUsd;

    console.log('[Fabricación Financial Info Debug]', {
      cantidadProducida,
      costoTotalCup,
      costoTotalUsd,
      precioVentaCup,
      precioVentaUsd,
      precioVentaTotalCup,
      precioVentaTotalUsd,
      gananciaCup,
      gananciaUsd,
      formDataProducto: formData.producto?.nombre,
      formDataTienda: formData.tienda?.nombre,
      servicioTiendaPrecioCup: formData.producto?.tiendas_servicio?.find((ts: any) => ts.id_tienda === formData.tienda?.id_tienda)?.precio_cup,
      servicioTiendaPrecioUsd: formData.producto?.tiendas_servicio?.find((ts: any) => ts.id_tienda === formData.tienda?.id_tienda)?.precio_usd,
    });

    // Calcular porcentaje basado en CUP (si hay precio de venta) o USD (si no hay CUP)
    let porcentajeGanancia = 0;
    if (precioVentaTotalCup > 0) {
      porcentajeGanancia = (gananciaCup / precioVentaTotalCup) * 100;
    } else if (precioVentaTotalUsd > 0) {
      porcentajeGanancia = (gananciaUsd / precioVentaTotalUsd) * 100;
    }

    console.log('[Fabricación Porcentaje]', { porcentajeGanancia });

    return {
      costoTotalCup: !isNaN(costoTotalCup) ? costoTotalCup : 0,
      costoTotalUsd: !isNaN(costoTotalUsd) ? costoTotalUsd : 0,
      precioCup: !isNaN(precioVentaCup) ? precioVentaCup : 0,
      precioUsd: !isNaN(precioVentaUsd) ? precioVentaUsd : 0,
      gananciaCup: !isNaN(gananciaCup) ? gananciaCup : 0,
      gananciaUsd: !isNaN(gananciaUsd) ? gananciaUsd : 0,
      porcentajeGananciaCup: !isNaN(porcentajeGanancia) ? porcentajeGanancia : 0,
      porcentajeGananciaUsd: !isNaN(porcentajeGanancia) ? porcentajeGanancia : 0
    };
  };

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (justSelectedProducto) {
        return;
      }
      
      const isMatchingSelectedProduct = formData.producto && 
        productoSearchText === formData.producto.nombre;
      
      if (productoSearchText.length >= 2 && !isMatchingSelectedProduct) {
        searchProductos(productoSearchText);
        setShowProductoDropdown(true);
      } else {
        setProductoSearchResults([]);
        setShowProductoDropdown(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [productoSearchText, formData.producto, justSelectedProducto]);

  // Handle gun scanner input - Event-based approach instead of aggressive polling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only process Enter if it comes from the scanner input
      if (e.key === 'Enter' && gunScannerInput.trim() && document.activeElement === gunScannerInputRef.current) {
        e.preventDefault();
        handleGunScannerCode(gunScannerInput.trim());
        setGunScannerInput('');
      }
    };

    // Detect user interaction
    const handleUserInteractionStart = () => {
      setIsUserInteracting(true);
    };

    const handleUserInteractionEnd = () => {
      // Only focus scanner if user is not in an input field
      const activeElement = document.activeElement;
      const isInInput = activeElement && (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.getAttribute('contenteditable') === 'true'
      );
      
      if (!isInInput && gunScannerInputRef.current && !isReadOnly) {
        gunScannerInputRef.current.focus({ preventScroll: true });
      }
    };

    // Event listeners to detect user interaction
    const events = ['mousedown', 'touchstart', 'keydown', 'focusin'];
    events.forEach(event => {
      window.addEventListener(event, handleUserInteractionStart, { capture: true });
    });

    // Detect when user stops interacting (no events for 1000ms)
    let interactionTimeout: NodeJS.Timeout;
    const resetInteractionTimer = () => {
      clearTimeout(interactionTimeout);
      interactionTimeout = setTimeout(handleUserInteractionEnd, 1000);
    };

    events.forEach(event => {
      window.addEventListener(event, resetInteractionTimer, { capture: true });
    });

    // Initial focus on scanner input
    if (gunScannerInputRef.current && !isReadOnly) {
      gunScannerInputRef.current.focus({ preventScroll: true });
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      events.forEach(event => {
        window.removeEventListener(event, handleUserInteractionStart, { capture: true });
        window.removeEventListener(event, resetInteractionTimer, { capture: true });
      });
      clearTimeout(interactionTimeout);
    };
  }, [gunScannerInput, isReadOnly]);

  const handleGunScannerCode = async (code: string) => {
    if (!formData.tienda) {
      showToast({ type: 'warning', message: 'Selecciona una tienda primero' });
      return;
    }

    // Debounce: prevent same code from being scanned within 2 seconds
    const now = Date.now();
    if (lastScannedCode === code && lastScannedTimestamp && now - lastScannedTimestamp < 2000) {
      return;
    }

    setLastScannedCode(code);
    setLastScannedTimestamp(now);

    try {
      const filters: any = { codigo: code, fetchProducto: true };
      filters.id_tienda = formData.tienda.id_tienda;

      const products = await getServicios(filters, 1, 10);
      
      if (products.data && products.data.length > 0) {
        const servicio = products.data[0];
        
        if (isFabricacionMode) {
          // En modo fabricación, el código escaneado es el producto final
          handleProductoSelect(servicio);
          showToast({ type: 'success', message: `Producto final cargado: ${servicio.nombre}` });
        } else if (isMultipleMode) {
          // En modo múltiple, buscar una entrada vacía primero
          const emptyEntrada = multipleEntradas.find(e => !e.producto);
          
          if (emptyEntrada) {
            // Rellenar la entrada vacía existente
            const tiendaServicio = servicio.tiendas_servicio?.find(
              (ts: any) => ts.id_tienda === formData.tienda.id_tienda
            );
            
            setMultipleEntradas(prev => prev.map(e => 
              e.id === emptyEntrada.id 
                ? {
                    ...e,
                    producto: servicio,
                    productoSearchText: servicio.nombre,
                    cantidad_entrada: '1',
                    costo_cup: tiendaServicio?.costo_cup?.toString() || servicio.costo_cup?.toString() || '',
                    costo_usd: tiendaServicio?.costo_usd?.toString() || servicio.costo_usd?.toString() || '',
                    stock_actual: servicio.cantidad || 0,
                  }
                : e
            ));
            setMultipleJustSelectedProducto(prev => ({ ...prev, [emptyEntrada.id]: true }));
            showToast({ type: 'success', message: `Producto agregado: ${servicio.nombre}` });
          } else {
            // Crear nueva entrada si no hay vacía
            const newId = Date.now();
            const tiendaServicio = servicio.tiendas_servicio?.find(
              (ts: any) => ts.id_tienda === formData.tienda.id_tienda
            );
            
            const newEntrada = {
              id: newId,
              producto: servicio,
              productoSearchText: servicio.nombre,
              cantidad_entrada: '1',
              costo_cup: tiendaServicio?.costo_cup?.toString() || servicio.costo_cup?.toString() || '',
              costo_usd: tiendaServicio?.costo_usd?.toString() || servicio.costo_usd?.toString() || '',
              fecha_vencimiento: '',
              stock_actual: servicio.cantidad || 0,
            };
            setMultipleEntradas(prev => [...prev, newEntrada]);
            setMultipleJustSelectedProducto(prev => ({ ...prev, [newId]: true }));
            showToast({ type: 'success', message: `Producto agregado: ${servicio.nombre}` });
          }
        } else {
          // En modo simple, cargar el producto
          handleProductoSelect(servicio);
          showToast({ type: 'success', message: `Producto cargado: ${servicio.nombre}` });
        }
      } else {
        showToast({ type: 'error', message: 'Producto no encontrado con este código' });
      }
    } catch (error) {
      console.error('Error searching product by code:', error);
      showToast({ type: 'error', message: 'Error al buscar producto' });
    }
  };

  // useEffect para búsqueda de productos insumo con debounce
  useEffect(() => {
    const timeoutIds: Record<number, NodeJS.Timeout> = {};
    
    fabricaciones.forEach((fabricacion) => {
      timeoutIds[fabricacion.id] = setTimeout(() => {
        if (fabricacionJustSelectedProducto[fabricacion.id]) {
          return;
        }
        
        const isMatchingSelectedProduct = fabricacion.producto && 
          fabricacion.productoSearchText === fabricacion.producto.nombre;
        
        if (fabricacion.productoSearchText && fabricacion.productoSearchText.length >= 2 && !isMatchingSelectedProduct) {
          handleFabricacionProductoSearch(fabricacion.id, fabricacion.productoSearchText);
          setFabricacionShowProductoDropdown(prev => ({ ...prev, [fabricacion.id]: true }));
        } else {
          setFabricacionProductoSearchResults(prev => ({ ...prev, [fabricacion.id]: [] }));
          setFabricacionShowProductoDropdown(prev => ({ ...prev, [fabricacion.id]: false }));
        }
      }, 500);
    });

    return () => {
      Object.values(timeoutIds).forEach(timeoutId => clearTimeout(timeoutId));
    };
  }, [fabricaciones, fabricacionJustSelectedProducto]);

  const filteredTiendas = tiendas.filter(t => 
    t.nombre.toLowerCase().includes(tiendaSearchText.toLowerCase())
  );

  const getFinancialInfo = () => {
    if (!formData.producto || !formData.tienda) return null;
    
    const cantidad = parseFloat(formData.cantidad_entrada) || 0;
    const costoCup = parseFloat(formData.costo_cup) || 0;
    const costoUsd = parseFloat(formData.costo_usd) || 0;
    const precioCup = parseFloat(formData.precio_cup) || 0;
    const precioUsd = parseFloat(formData.precio_usd) || 0;
    
    const costoTotalCup = cantidad * costoCup;
    const costoTotalUsd = cantidad * costoUsd;
    const gananciaCup = cantidad * (precioCup - costoCup);
    const gananciaUsd = cantidad * (precioUsd - costoUsd);
    const porcentajeGananciaCup = precioCup > 0 ? ((precioCup - costoCup) / precioCup) * 100 : 0;
    
    return {
      costoTotalCup,
      costoTotalUsd,
      gananciaCup,
      gananciaUsd,
      porcentajeGananciaCup,
      precioCup,
      precioUsd,
    };
  };

  const getMultipleFinancialInfo = () => {
    if (multipleEntradas.length === 0) {
      return null;
    }

    let costoTotalCup = 0;
    let costoTotalUsd = 0;
    let precioTotalCup = 0;
    let precioTotalUsd = 0;
    let cantidadTotal = 0;

    multipleEntradas.forEach((entrada: any) => {
      const cantidad = parseFloat(entrada.cantidad_entrada) || 0;
      const costoCup = parseFloat(entrada.costo_cup) || 0;
      const costoUsd = parseFloat(entrada.costo_usd) || 0;

      // Get prices from producto-tienda relationship
      let precioCup = 0;
      let precioUsd = 0;

      if (entrada.producto && formData.tienda) {
        const servicioTienda = entrada.producto.tiendas_servicio?.find(
          (ts: any) => ts.id_tienda === formData.tienda.id_tienda
        );
        precioCup = parseFloat(servicioTienda?.precio_cup) || 0;
        precioUsd = parseFloat(servicioTienda?.precio_usd) || 0;
      }

      costoTotalCup += costoCup * cantidad;
      costoTotalUsd += costoUsd * cantidad;
      precioTotalCup += precioCup * cantidad;
      precioTotalUsd += precioUsd * cantidad;
      cantidadTotal += cantidad;
    });

    // Calculate average prices
    const precioPromedioCup = cantidadTotal > 0 ? precioTotalCup / cantidadTotal : 0;
    const precioPromedioUsd = cantidadTotal > 0 ? precioTotalUsd / cantidadTotal : 0;

    // Calculate total expected profit (using average prices)
    const gananciaTotalCup = precioTotalCup - costoTotalCup;
    const gananciaTotalUsd = precioTotalUsd - costoTotalUsd;

    // Calculate average profit percentage
    const porcentajeGananciaCup = precioTotalCup > 0 ? (gananciaTotalCup / precioTotalCup) * 100 : 0;
    const porcentajeGananciaUsd = precioTotalUsd > 0 ? (gananciaTotalUsd / precioTotalUsd) * 100 : 0;

    return {
      costoTotalCup: !isNaN(costoTotalCup) ? costoTotalCup : 0,
      costoTotalUsd: !isNaN(costoTotalUsd) ? costoTotalUsd : 0,
      precioCup: !isNaN(precioPromedioCup) ? precioPromedioCup : 0,
      precioUsd: !isNaN(precioPromedioUsd) ? precioPromedioUsd : 0,
      gananciaCup: !isNaN(gananciaTotalCup) ? gananciaTotalCup : 0,
      gananciaUsd: !isNaN(gananciaTotalUsd) ? gananciaTotalUsd : 0,
      porcentajeGananciaCup: !isNaN(porcentajeGananciaCup) ? porcentajeGananciaCup : 0,
      porcentajeGananciaUsd: !isNaN(porcentajeGananciaUsd) ? porcentajeGananciaUsd : 0
    };
  };

  const calcularCostoPromedioPonderado = async (producto: any, tienda: any, nuevaCantidad: any, nuevoCostoCup: any, nuevoCostoUsd: any) => {
    try {
      const servicioTienda = producto.tiendas_servicio?.find(ts => ts.id_tienda === tienda.id_tienda);
      
      if (!servicioTienda) {
        return { costo_cup: nuevoCostoCup, costo_usd: nuevoCostoUsd };
      }

      const cantidadActual = parseFloat(servicioTienda.cantidad) || 0;
      const costoActualCup = parseFloat(servicioTienda.costo_cup) || 0;
      const costoActualUsd = parseFloat(servicioTienda.costo_usd) || 0;
      const nuevaCantidadNum = parseFloat(nuevaCantidad);

      const cantidadTotal = cantidadActual + nuevaCantidadNum;
      const costoTotalCup = (costoActualCup * cantidadActual) + (nuevoCostoCup * nuevaCantidadNum);
      const costoTotalUsd = (costoActualUsd * cantidadActual) + (nuevoCostoUsd * nuevaCantidadNum);

      const nuevoCostoPromedioCup = costoTotalCup / cantidadTotal;
      const nuevoCostoPromedioUsd = costoTotalUsd / cantidadTotal;

      return {
        costo_cup: parseFloat(nuevoCostoPromedioCup.toFixed(5)),
        costo_usd: parseFloat(nuevoCostoPromedioUsd.toFixed(5)),
      };
    } catch (error) {
      return { costo_cup: nuevoCostoCup, costo_usd: nuevoCostoUsd };
    }
  };

  const checkAndShowCostSuggestion = async () => {
    if (config.applyWeightedAverageCost && isAddMode && !isEditMode) {
      try {
        const costoCup = parseFloat(formData.costo_cup) || 0;
        const costoUsd = parseFloat(formData.costo_usd) || 0;
        
        const nuevosCostos = await calcularCostoPromedioPonderado(
          formData.producto,
          formData.tienda,
          formData.cantidad_entrada,
          costoCup,
          costoUsd
        );
        
        const diffCup = Math.abs(nuevosCostos.costo_cup - costoCup);
        const diffUsd = Math.abs(nuevosCostos.costo_usd - costoUsd);
        const threshold = 0.01;
        
        if (diffCup < threshold && diffUsd < threshold) {
          executeSave();
          return;
        }
        
        setCurrentCosts({
          costo_cup: costoCup,
          costo_usd: costoUsd,
        } as any);
        
        setSuggestedCosts({
          costo_cup: nuevosCostos.costo_cup,
          costo_usd: nuevosCostos.costo_usd,
        } as any);
        
        setShowCostSuggestionModal(true);
      } catch (error) {
        executeSave();
      }
    } else {
      executeSave();
    }
  };

  const handleKeepCurrentCosts = () => {
    setShowCostSuggestionModal(false);
    executeSave();
  };

  const handleUseSuggestedCosts = () => {
    if (!suggestedCosts) return;
    setFormData(prev => ({
      ...prev,
      costo_cup: (suggestedCosts as any).costo_cup,
      costo_usd: (suggestedCosts as any).costo_usd,
    }));
    setShowCostSuggestionModal(false);
    executeSave();
  };

  const executeSave = async () => {
    try {
      setIsSaving(true);
      // TODO: Implement API call to save entrada
      showToast({ type: 'success', message: 'Entrada guardada correctamente' });
      // Wait a moment for the toast to be visible before navigating
      setTimeout(() => {
        router.back();
      }, 500);
    } catch (error) {
      showToast({ type: 'error', message: 'Error al guardar la entrada' });
    } finally {
      setIsSaving(false);
    }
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

      {/* Hidden input for gun scanner */}
      <input
        ref={gunScannerInputRef}
        type="text"
        value={gunScannerInput}
        onChange={(e) => setGunScannerInput(e.target.value)}
        style={{ position: 'absolute', opacity: 0, top: -1000, left: -1000 }}
        tabIndex={-1}
      />

      <div 
        className="min-h-screen"
        style={{ backgroundColor: colors.background }}
      >
        <Header 
          showBackButton={true}
          onBackPress={() => router.push('/entradas')}
          isDark={isDarkMode}
          title={isEditMode ? 'Editar Entrada' : isViewMode ? 'Ver Entrada' : 'Nueva Entrada'}
        />

        {/* Main Container */}
        <div className="pt-20 px-4 md:px-4 lg:px-4 pb-8 max-w-4xl mx-auto">
        <div 
          className="rounded-2xl p-6"
          style={{ backgroundColor: colors.surface }}
        >
          {/* Mode Switch */}
          {isAddMode && !isReadOnly && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-center w-full" style={{ color: colors.onSurface }}>
                  Entradas
                </h3>
              </div>
              <div className="flex gap-2 p-1 rounded-lg" style={{ backgroundColor: colors.background, borderColor: colors.outlineVariant, border: '1px solid' }}>
                <button
                  className="flex-1 rounded-lg px-4 py-2 transition-colors font-medium"
                  style={{ 
                    backgroundColor: !isMultipleMode && !isFabricacionMode ? colors.primary : 'transparent',
                    color: !isMultipleMode && !isFabricacionMode ? '#fff' : colors.outline
                  }}
                  onClick={() => {
                    if (isMultipleMode || isFabricacionMode) {
                      setIsMultipleMode(false);
                      setIsFabricacionMode(false);
                      setMultipleEntradas([]);
                      setFabricaciones([]);
                    }
                  }}
                >
                  Simples
                </button>
                <button
                  className="flex-1 rounded-lg px-4 py-2 transition-colors font-medium"
                  style={{ 
                    backgroundColor: isMultipleMode ? colors.primary : 'transparent',
                    color: isMultipleMode ? '#fff' : colors.outline
                  }}
                  onClick={() => {
                    if (!isMultipleMode) {
                      setIsMultipleMode(true);
                      setIsFabricacionMode(false);
                      setFabricaciones([]);
                      addNewEntrada();
                    }
                  }}
                >
                  Múltiples
                </button>
                <button
                  className="flex-1 rounded-lg px-4 py-2 transition-colors font-medium"
                  style={{ 
                    backgroundColor: isFabricacionMode ? colors.primary : 'transparent',
                    color: isFabricacionMode ? '#fff' : colors.outline
                  }}
                  onClick={() => {
                    if (!isFabricacionMode) {
                      setIsFabricacionMode(true);
                      setIsMultipleMode(false);
                      setMultipleEntradas([]);
                      addNewFabricacion();
                    }
                  }}
                >
                  Fabricación
                </button>
              </div>
            </div>
          )}

          {/* Individual Form */}
          {!isMultipleMode && !isFabricacionMode && (
            <>
              {/* Producto Selection */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                  Producto *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Buscar producto..."
                    value={productoSearchText}
                    onChange={(e) => {
                      setProductoSearchText(e.target.value);
                      setJustSelectedProducto(false);
                    }}
                    disabled={isReadOnly}
                  />
                  {showProductoDropdown && !isReadOnly && (
                    <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden max-h-60 overflow-y-auto" style={{ backgroundColor: colors.surface, border: '1px solid ' + colors.outlineVariant }}>
                      {isSearchingProductos ? (
                        <div className="flex items-center justify-center py-4">
                          <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }} />
                        </div>
                      ) : productoSearchResults.length > 0 ? (
                        productoSearchResults.map((producto, index) => (
                          <button
                            key={producto.id_servicio}
                            className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                            style={{ color: colors.onSurface }}
                            onClick={() => handleProductoSelect(producto)}
                          >
                            {producto.nombre}
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3" style={{ color: colors.outline }}>
                          No se encontraron productos
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Tienda and Cantidad */}
              <div className="mb-4 grid grid-cols-12 gap-4">
                <div className="col-span-8">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Tienda *
                  </label>
                  <div className="relative">
                    <button
                      className="w-full rounded-lg px-4 py-3 border flex justify-between items-center"
                      style={{ 
                        backgroundColor: colors.background, 
                        borderColor: colors.outlineVariant
                      }}
                      onClick={() => !isReadOnly && setShowTiendaDropdown(!showTiendaDropdown)}
                      disabled={isReadOnly}
                    >
                      <span style={{ color: formData.tienda ? colors.onSurface : colors.outline }}>
                        {formData.tienda?.nombre || 'Seleccionar...'}
                      </span>
                      {!isReadOnly && (
                        showTiendaDropdown ? <ChevronUp size={20} style={{ color: colors.outline }} /> : <ChevronDown size={20} style={{ color: colors.outline }} />
                      )}
                    </button>
                    
                    {showTiendaDropdown && !isReadOnly && (
                      <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden max-h-60 overflow-y-auto" style={{ backgroundColor: colors.surface, border: '1px solid ' + colors.outlineVariant }}>
                        <div className="p-2" style={{ borderBottom: '1px solid ' + colors.outlineVariant }}>
                          <div className="flex items-center gap-2">
                            <Search size={16} style={{ color: colors.outline }} />
                            <input
                              type="text"
                              className="flex-1 bg-transparent border-none focus:outline-none"
                              style={{ color: colors.onSurface }}
                              placeholder="Buscar tienda..."
                              value={tiendaSearchText}
                              onChange={(e) => setTiendaSearchText(e.target.value)}
                            />
                          </div>
                        </div>
                        {filteredTiendas.length > 0 ? (
                          filteredTiendas.map((tienda, index) => (
                            <button
                              key={tienda.id_tienda}
                              className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                              style={{ color: colors.onSurface }}
                              onClick={() => handleTiendaSelect(tienda)}
                            >
                              {tienda.nombre}
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3" style={{ color: colors.outline }}>
                            No se encontraron tiendas
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="col-span-4">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Cant. Entrante *
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Cantidad"
                    value={getFormattedValue(formData.cantidad_entrada, 'cantidad_entrada')}
                    onChange={(e) => {
                      const numericValue = handleNumericInput(e.target.value);
                      setInputValues(prev => ({ ...prev, cantidad_entrada: numericValue }));
                      setFormData(prev => ({ ...prev, cantidad_entrada: numericValue }));
                    }}
                    onFocus={() => handleFieldFocus('cantidad_entrada', formData.cantidad_entrada)}
                    onBlur={() => handleFieldBlur('cantidad_entrada')}
                    disabled={isReadOnly}
                  />
                  {(isViewMode || isEditMode) && getCantidadStatus() && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-sm" style={{ color: colors.outline }}>
                        Cant. Actual:
                      </span>
                      <span
                        className="px-2 py-1 rounded-full text-xs font-semibold"
                        style={{ 
                          backgroundColor: getCantidadStatus()?.bgColor,
                          color: getCantidadStatus()?.color,
                          borderColor: getCantidadStatus()?.borderColor,
                          border: '1px solid'
                        }}
                      >
                        {entrada?.cantidad_restante || 0}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Costos */}
              <div className="mb-4 grid grid-cols-12 gap-4">
                <div className="col-span-6">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Costo CUP *
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Costo CUP"
                    value={getFormattedValue(formData.costo_cup, 'costo_cup')}
                    onChange={(e) => {
                      const numericValue = handleNumericInput(e.target.value);
                      setInputValues(prev => ({ ...prev, costo_cup: numericValue }));
                      setFormData(prev => ({ ...prev, costo_cup: numericValue }));
                    }}
                    onFocus={() => handleFieldFocus('costo_cup', formData.costo_cup)}
                    onBlur={() => handleFieldBlur('costo_cup')}
                    disabled={isReadOnly}
                  />
                </div>

                <div className="col-span-6">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Costo USD *
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Costo USD"
                    value={getFormattedValue(formData.costo_usd, 'costo_usd')}
                    onChange={(e) => {
                      const numericValue = handleNumericInput(e.target.value);
                      setInputValues(prev => ({ ...prev, costo_usd: numericValue }));
                      setFormData(prev => ({ ...prev, costo_usd: numericValue }));
                    }}
                    onFocus={() => handleFieldFocus('costo_usd', formData.costo_usd)}
                    onBlur={() => handleFieldBlur('costo_usd')}
                    disabled={isReadOnly}
                  />
                </div>
              </div>

              {/* Precios (solo cuando no existe relación producto-tienda) */}
              {isAddMode && formData.producto && formData.tienda && !formData.producto.tiendas_servicio?.find(
                ts => ts.id_tienda === formData.tienda.id_tienda
              ) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                      Precio CUP *
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant
                      }}
                      placeholder="Precio CUP"
                      value={getFormattedValue(formData.precio_cup, 'precio_cup')}
                      onChange={(e) => {
                        const numericValue = handleNumericInput(e.target.value);
                        setInputValues(prev => ({ ...prev, precio_cup: numericValue }));
                        setFormData(prev => ({ ...prev, precio_cup: numericValue }));
                      }}
                      onFocus={() => handleFieldFocus('precio_cup', formData.precio_cup)}
                      onBlur={() => handleFieldBlur('precio_cup')}
                      disabled={isReadOnly}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                      Precio USD *
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant
                      }}
                      placeholder="Precio USD"
                      value={getFormattedValue(formData.precio_usd, 'precio_usd')}
                      onChange={(e) => {
                        const numericValue = handleNumericInput(e.target.value);
                        setInputValues(prev => ({ ...prev, precio_usd: numericValue }));
                        setFormData(prev => ({ ...prev, precio_usd: numericValue }));
                      }}
                      onFocus={() => handleFieldFocus('precio_usd', formData.precio_usd)}
                      onBlur={() => handleFieldBlur('precio_usd')}
                      disabled={isReadOnly}
                    />
                  </div>
                </div>
              )}

              {/* Fechas */}
              {formData.producto?.producto?.isVencible ? (
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                      Fecha Vencimiento *
                    </label>
                    <input
                      type="date"
                      className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        colorScheme: isDarkMode ? 'dark' : 'light'
                      }}
                      value={formData.fecha_vencimiento}
                      onChange={(e) => setFormData(prev => ({ ...prev, fecha_vencimiento: e.target.value }))}
                      disabled={isReadOnly}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                      Fecha de Entrada
                    </label>
                    <input
                      type="date"
                      className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant,
                        colorScheme: isDarkMode ? 'dark' : 'light'
                      }}
                      value={formData.fecha}
                      onChange={(e) => setFormData(prev => ({ ...prev, fecha: e.target.value }))}
                      disabled={isReadOnly}
                    />
                  </div>
                </div>
              ) : (
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Fecha de Entrada
                  </label>
                  <input
                    type="date"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant,
                      colorScheme: isDarkMode ? 'dark' : 'light'
                    }}
                    value={formData.fecha}
                    onChange={(e) => setFormData(prev => ({ ...prev, fecha: e.target.value }))}
                    disabled={isReadOnly}
                  />
                </div>
              )}
            </>
          )}

          {/* Proveedor - No mostrar en modo fabricación */}
          {!isFabricacionMode && (
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                Nombre del Proveedor
              </label>
              <input
                type="text"
                className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                style={{ 
                  backgroundColor: colors.background, 
                  color: colors.onSurface, 
                  borderColor: colors.outlineVariant
                }}
                placeholder="Proveedor (opcional)"
                value={formData.nombre_proveedor}
                onChange={(e) => setFormData(prev => ({ ...prev, nombre_proveedor: e.target.value }))}
                disabled={isReadOnly}
              />
            </div>
          )}

          {/* Common fields for multiple/fabrication mode */}
          {(isMultipleMode || isFabricacionMode) && (
            <>
              {/* Tienda */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                  Tienda *
                </label>
                <div className="relative">
                  <button
                    className="w-full rounded-lg px-4 py-3 border flex justify-between items-center"
                    style={{ 
                      backgroundColor: colors.background, 
                      borderColor: colors.outlineVariant
                    }}
                    onClick={() => !isReadOnly && setShowTiendaDropdown(!showTiendaDropdown)}
                    disabled={isReadOnly}
                  >
                    <span style={{ color: formData.tienda ? colors.onSurface : colors.outline }}>
                      {formData.tienda?.nombre || 'Seleccionar...'}
                    </span>
                    {!isReadOnly && (
                      showTiendaDropdown ? <ChevronUp size={20} style={{ color: colors.outline }} /> : <ChevronDown size={20} style={{ color: colors.outline }} />
                    )}
                  </button>
                  
                  {showTiendaDropdown && !isReadOnly && (
                    <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden max-h-60 overflow-y-auto" style={{ backgroundColor: colors.surface, border: '1px solid ' + colors.outlineVariant }}>
                      <div className="p-2" style={{ borderBottom: '1px solid ' + colors.outlineVariant }}>
                        <div className="flex items-center gap-2">
                          <Search size={16} style={{ color: colors.outline }} />
                          <input
                            type="text"
                            className="flex-1 bg-transparent border-none focus:outline-none"
                            style={{ color: colors.onSurface }}
                            placeholder="Buscar tienda..."
                            value={tiendaSearchText}
                            onChange={(e) => setTiendaSearchText(e.target.value)}
                          />
                        </div>
                      </div>
                      {filteredTiendas.length > 0 ? (
                        filteredTiendas.map((tienda, index) => (
                          <button
                            key={tienda.id_tienda}
                            className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                            style={{ color: colors.onSurface }}
                            onClick={() => handleTiendaSelect(tienda)}
                          >
                            {tienda.nombre}
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3" style={{ color: colors.outline }}>
                          No se encontraron tiendas
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Fecha de Entrada */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                  Fecha de Entrada
                </label>
                <input
                  type="date"
                  className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                  style={{ 
                    backgroundColor: colors.background, 
                    color: colors.onSurface, 
                    borderColor: colors.outlineVariant,
                    colorScheme: isDarkMode ? 'dark' : 'light'
                  }}
                  value={formData.fecha}
                  onChange={(e) => setFormData(prev => ({ ...prev, fecha: e.target.value }))}
                  disabled={isReadOnly}
                />
              </div>
            </>
          )}

          {/* Multiple Entradas List */}
          {isMultipleMode && multipleEntradas.map((entrada, index) => (
            <div 
              key={entrada.id} 
              ref={(el) => {
                if (el) multipleEntradaContainerRefs.current[entrada.id] = el;
              }}
              className="mb-4 p-4 rounded-lg" 
              style={{ backgroundColor: colors.background, border: '1px solid ' + colors.outlineVariant }}
            >
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold" style={{ color: colors.onSurface }}>
                  Producto {index + 1}
                </h4>
                {multipleEntradas.length > 1 && (
                  <button
                    onClick={() => removeEntrada(entrada.id)}
                    className="p-1"
                  >
                    <X size={20} style={{ color: '#F44336' }} />
                  </button>
                )}
              </div>

              {/* Producto */}
              <div className="mb-3">
                <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                  Producto *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.surface, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Buscar producto..."
                    value={entrada.productoSearchText}
                    onChange={(e) => {
                      updateMultipleEntrada(entrada.id, 'productoSearchText', e.target.value);
                    }}
                    disabled={isReadOnly}
                  />
                  {multipleShowProductoDropdown[entrada.id] && !isReadOnly && (
                    <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden" style={{ backgroundColor: colors.surface, border: '1px solid ' + colors.outlineVariant, maxHeight: '300px', overflowY: 'auto' }}>
                      {multipleIsSearchingProductos[entrada.id] ? (
                        <div className="flex items-center justify-center py-4">
                          <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }} />
                        </div>
                      ) : multipleProductoSearchResults[entrada.id]?.length > 0 ? (
                        multipleProductoSearchResults[entrada.id].map((producto, index) => (
                          <button
                            key={producto.id_servicio}
                            type="button"
                            className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                            style={{ color: colors.onSurface }}
                            onClick={() => handleMultipleProductoSelect(entrada.id, producto)}
                          >
                            {producto.nombre}
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3" style={{ color: colors.outline }}>
                          No se encontraron productos
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Cantidad */}
              <div className="mb-3">
                <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                  Cantidad *
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                  style={{ 
                    backgroundColor: colors.surface, 
                    color: colors.onSurface, 
                    borderColor: colors.outlineVariant
                  }}
                  placeholder="Cantidad"
                  value={entrada.cantidad_entrada}
                  onChange={(e) => {
                    const numericValue = handleNumericInput(e.target.value);
                    updateMultipleEntrada(entrada.id, 'cantidad_entrada', numericValue);
                  }}
                  disabled={isReadOnly}
                />
              </div>

              {/* Costos */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Costo CUP *
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.surface, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Costo CUP"
                    value={entrada.costo_cup}
                    onChange={(e) => {
                      const numericValue = handleNumericInput(e.target.value);
                      updateMultipleEntrada(entrada.id, 'costo_cup', numericValue);
                    }}
                    disabled={isReadOnly}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Costo USD *
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.surface, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Costo USD"
                    value={entrada.costo_usd}
                    onChange={(e) => {
                      const numericValue = handleNumericInput(e.target.value);
                      updateMultipleEntrada(entrada.id, 'costo_usd', numericValue);
                    }}
                    disabled={isReadOnly}
                  />
                </div>
              </div>

              {/* Fecha Vencimiento */}
              {entrada.producto?.producto?.isVencible && (
                <div className="mb-3">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Fecha Vencimiento *
                  </label>
                  <input
                    type="date"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant,
                      colorScheme: isDarkMode ? 'dark' : 'light'
                    }}
                    value={entrada.fecha_vencimiento}
                    onChange={(e) => updateMultipleEntrada(entrada.id, 'fecha_vencimiento', e.target.value)}
                    onClick={(e) => {
                      (e.target as HTMLInputElement).showPicker?.();
                    }}
                    disabled={isReadOnly}
                  />
                </div>
              )}
            </div>
          ))}

          {/* Add Product Button (Multiple Mode) */}
          {isMultipleMode && !isReadOnly && (
            <button
              className="w-full rounded-lg px-4 py-3 flex items-center justify-center gap-2 transition-colors mb-4"
              style={{ 
                backgroundColor: multipleEntradas[multipleEntradas.length - 1]?.producto !== null ? colors.primary : colors.outlineVariant,
                color: multipleEntradas[multipleEntradas.length - 1]?.producto !== null ? '#fff' : colors.outline,
                opacity: multipleEntradas[multipleEntradas.length - 1]?.producto !== null ? 1 : 0.5
              }}
              onClick={() => addNewEntrada()}
              disabled={multipleEntradas[multipleEntradas.length - 1]?.producto === null}
            >
              <Plus size={20} />
              Agregar otro producto
            </button>
          )}

          {/* Product Count Info */}
          {isMultipleMode && (
            <div className="flex items-center gap-2 p-3 rounded-lg mb-4" style={{ backgroundColor: colors.primaryContainer }}>
              <Info size={18} style={{ color: isDarkMode ? colors.primary : '#fff' }} />
              <span className="text-sm" style={{ color: isDarkMode ? colors.primary : '#fff' }}>
                Total: {multipleEntradas.filter(e => e.producto !== null).length} {multipleEntradas.filter(e => e.producto !== null).length === 1 ? 'producto' : 'productos'}
              </span>
            </div>
          )}

          {/* Financial Information Section - Multiple Mode */}
          {isMultipleMode && getMultipleFinancialInfo() && (
            <div 
              className="rounded-2xl p-5 mb-4 border"
              style={{ 
                backgroundColor: isDarkMode ? 'rgba(30, 41, 59, 0.8)' : 'rgba(248, 250, 252, 0.8)', 
                borderColor: isDarkMode ? 'rgba(148, 163, 184, 0.3)' : 'rgba(203, 213, 225, 0.5)' 
              }}
            >
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={20} style={{ color: colors.primary }} />
                <h3 className="text-lg font-semibold" style={{ color: colors.onSurface }}>
                  Información Financiera
                </h3>
              </div>
              
              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo Total CUP</p>
                  <p className="text-xl font-semibold" style={{ color: colors.primary }}>
                    ${(getMultipleFinancialInfo()?.costoTotalCup || 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo Total USD</p>
                  <p className="text-xl font-semibold" style={{ color: colors.primary }}>
                    ${(getMultipleFinancialInfo()?.costoTotalUsd || 0).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Precio CUP en Tienda</p>
                  <p className="text-xl font-semibold" style={{ color: colors.onSurface }}>
                    ${(getMultipleFinancialInfo()?.precioCup || 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Precio USD en Tienda</p>
                  <p className="text-xl font-semibold" style={{ color: colors.onSurface }}>
                    ${(getMultipleFinancialInfo()?.precioUsd || 0).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Ganancia Esperada CUP</p>
                  <div 
                    className="inline-block px-3 py-1 rounded-lg border"
                    style={{ 
                      backgroundColor: (getMultipleFinancialInfo()?.gananciaCup || 0) >= 0 
                        ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                        : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                      borderColor: (getMultipleFinancialInfo()?.gananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' 
                    }}
                  >
                    <p className="text-xl font-semibold" style={{ color: (getMultipleFinancialInfo()?.gananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                      ${(getMultipleFinancialInfo()?.gananciaCup || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Ganancia Esperada USD</p>
                  <div 
                    className="inline-block px-3 py-1 rounded-lg border"
                    style={{ 
                      backgroundColor: (getMultipleFinancialInfo()?.gananciaUsd || 0) >= 0 
                        ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                        : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                      borderColor: (getMultipleFinancialInfo()?.gananciaUsd || 0) >= 0 ? '#4CAF50' : '#F44336' 
                    }}
                  >
                    <p className="text-xl font-semibold" style={{ color: (getMultipleFinancialInfo()?.gananciaUsd || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                      ${(getMultipleFinancialInfo()?.gananciaUsd || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

              <div>
                <p className="text-sm mb-1" style={{ color: colors.outline }}>% Ganancia CUP y USD</p>
                <div 
                  className="inline-block px-3 py-1 rounded-lg border"
                  style={{ 
                    backgroundColor: (getMultipleFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 
                      ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                      : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                    borderColor: (getMultipleFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' 
                  }}
                >
                  <p className="text-xl font-semibold" style={{ color: (getMultipleFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                    {(getMultipleFinancialInfo()?.porcentajeGananciaCup || 0).toFixed(2)}%
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Financial Information Section - Simple Mode */}
          {!isMultipleMode && !isFabricacionMode && getFinancialInfo() && (
            <div 
              className="rounded-2xl p-5 mb-4 border"
              style={{ 
                backgroundColor: isDarkMode ? 'rgba(30, 41, 59, 0.8)' : 'rgba(248, 250, 252, 0.8)', 
                borderColor: isDarkMode ? 'rgba(148, 163, 184, 0.3)' : 'rgba(203, 213, 225, 0.5)' 
              }}
            >
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={20} style={{ color: colors.primary }} />
                <h3 className="text-lg font-semibold" style={{ color: colors.onSurface }}>
                  Información Financiera
                </h3>
              </div>
              
              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo Total CUP</p>
                  <p className="text-xl font-semibold" style={{ color: colors.primary }}>
                    ${(getFinancialInfo()?.costoTotalCup || 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo Total USD</p>
                  <p className="text-xl font-semibold" style={{ color: colors.primary }}>
                    ${(getFinancialInfo()?.costoTotalUsd || 0).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Precio CUP en Tienda</p>
                  <p className="text-xl font-semibold" style={{ color: colors.onSurface }}>
                    ${(getFinancialInfo()?.precioCup || 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Precio USD en Tienda</p>
                  <p className="text-xl font-semibold" style={{ color: colors.onSurface }}>
                    ${(getFinancialInfo()?.precioUsd || 0).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Ganancia Esperada CUP</p>
                  <div 
                    className="inline-block px-3 py-1 rounded-lg border"
                    style={{ 
                      backgroundColor: (getFinancialInfo()?.gananciaCup || 0) >= 0 
                        ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                        : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                      borderColor: (getFinancialInfo()?.gananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' 
                    }}
                  >
                    <p className="text-xl font-semibold" style={{ color: (getFinancialInfo()?.gananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                      ${(getFinancialInfo()?.gananciaCup || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-sm mb-1" style={{ color: colors.outline }}>Ganancia Esperada USD</p>
                  <div 
                    className="inline-block px-3 py-1 rounded-lg border"
                    style={{ 
                      backgroundColor: (getFinancialInfo()?.gananciaUsd || 0) >= 0 
                        ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                        : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                      borderColor: (getFinancialInfo()?.gananciaUsd || 0) >= 0 ? '#4CAF50' : '#F44336' 
                    }}
                  >
                    <p className="text-xl font-semibold" style={{ color: (getFinancialInfo()?.gananciaUsd || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                      ${(getFinancialInfo()?.gananciaUsd || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

              <div>
                <p className="text-sm mb-1" style={{ color: colors.outline }}>% Ganancia CUP y USD</p>
                <div 
                  className="inline-block px-3 py-1 rounded-lg border"
                  style={{ 
                    backgroundColor: (getFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 
                      ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                      : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                    borderColor: (getFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' 
                  }}
                >
                  <p className="text-xl font-semibold" style={{ color: (getFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                    {(getFinancialInfo()?.porcentajeGananciaCup || 0).toFixed(2)}%
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Fabricación Form */}
          {isFabricacionMode && (
            <>
              {/* Producto Final y Cantidad Producida */}
              <div className="mb-4 grid grid-cols-12 gap-4">
                <div className="col-span-8">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Producto Final *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                      style={{ 
                        backgroundColor: colors.background, 
                        color: colors.onSurface, 
                        borderColor: colors.outlineVariant
                      }}
                      placeholder="Buscar producto final..."
                      value={productoSearchText}
                      onChange={(e) => {
                        setProductoSearchText(e.target.value);
                        setJustSelectedProducto(false);
                      }}
                      disabled={isReadOnly}
                    />
                    {showProductoDropdown && !isReadOnly && (
                      <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden max-h-60 overflow-y-auto" style={{ backgroundColor: colors.surface, border: '1px solid ' + colors.outlineVariant }}>
                        {isSearchingProductos ? (
                          <div className="flex items-center justify-center py-4">
                            <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }} />
                          </div>
                        ) : productoSearchResults.length > 0 ? (
                          productoSearchResults.map((producto, index) => (
                            <button
                              key={producto.id_servicio}
                              className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                              style={{ color: colors.onSurface }}
                              onClick={() => handleProductoSelect(producto)}
                            >
                              {producto.nombre}
                            </button>
                          ))
                        ) : (
                          <div className="px-4 py-3" style={{ color: colors.outline }}>
                            No se encontraron productos
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="col-span-4">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Cant.Prod *
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant
                    }}
                    placeholder="Cantidad"
                    value={getFormattedValue(formData.cantidad_entrada, 'cantidad_entrada')}
                    onChange={(e) => {
                      const numericValue = handleNumericInput(e.target.value);
                      setInputValues(prev => ({ ...prev, cantidad_entrada: numericValue }));
                      setFormData(prev => ({ ...prev, cantidad_entrada: numericValue }));
                    }}
                    onFocus={() => handleFieldFocus('cantidad_entrada', formData.cantidad_entrada)}
                    onBlur={() => handleFieldBlur('cantidad_entrada')}
                    disabled={isReadOnly}
                  />
                  {(isViewMode || isEditMode) && getCantidadStatus() && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-sm" style={{ color: colors.outline }}>
                        Cant. Actual:
                      </span>
                      <span
                        className="px-2 py-1 rounded-full text-xs font-semibold"
                        style={{ 
                          backgroundColor: getCantidadStatus()?.bgColor,
                          color: getCantidadStatus()?.color,
                          borderColor: getCantidadStatus()?.borderColor,
                          border: '1px solid'
                        }}
                      >
                        {entrada?.cantidad_restante || 0}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Fecha de Vencimiento (si producto es vencible) */}
              {formData.producto?.producto?.isVencible && (
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                    Fecha de Vencimiento *
                  </label>
                  <input
                    type="date"
                    className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                    style={{ 
                      backgroundColor: colors.background, 
                      color: colors.onSurface, 
                      borderColor: colors.outlineVariant,
                      colorScheme: isDarkMode ? 'dark' : 'light'
                    }}
                    value={formData.fecha_vencimiento}
                    onChange={(e) => setFormData(prev => ({ ...prev, fecha_vencimiento: e.target.value }))}
                    disabled={isReadOnly}
                  />
                </div>
              )}

              {/* Lista de Insumos */}
              {fabricaciones.map((fabricacion, index) => (
                <div key={fabricacion.id} className="mb-4 p-4 rounded-lg" style={{ backgroundColor: colors.background, border: '1px solid ' + colors.outlineVariant }}>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold" style={{ color: colors.onSurface }}>
                      Insumo {index + 1}
                    </h4>
                    {fabricaciones.length > 1 && (
                      <button
                        onClick={() => removeFabricacion(fabricacion.id)}
                        className="p-1"
                      >
                        <X size={20} style={{ color: '#F44336' }} />
                      </button>
                    )}
                  </div>

                  {/* Producto Insumo y Cantidad */}
                  <div className="mb-3 grid grid-cols-12 gap-4">
                    <div className="col-span-8">
                      <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                        Producto Insumo *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                          style={{ 
                            backgroundColor: colors.surface, 
                            color: colors.onSurface, 
                            borderColor: colors.outlineVariant
                          }}
                          placeholder="Buscar insumo..."
                          value={fabricacion.productoSearchText}
                          onChange={(e) => {
                            updateFabricacion(fabricacion.id, 'productoSearchText', e.target.value);
                            setFabricacionJustSelectedProducto(prev => ({ ...prev, [fabricacion.id]: false }));
                            handleFabricacionProductoSearch(fabricacion.id, e.target.value);
                          }}
                          disabled={isReadOnly}
                        />
                        {fabricacionShowProductoDropdown[fabricacion.id] && !isReadOnly && (
                          <div className="absolute z-10 w-full mt-1 rounded-lg overflow-hidden max-h-60 overflow-y-auto" style={{ backgroundColor: colors.surface, border: '1px solid ' + colors.outlineVariant }}>
                            {fabricacionIsSearchingProductos[fabricacion.id] ? (
                              <div className="flex items-center justify-center py-4">
                                <div className="w-5 h-5 border-2 border-t-2 rounded-full animate-spin" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }} />
                              </div>
                            ) : fabricacionProductoSearchResults[fabricacion.id]?.length > 0 ? (
                              fabricacionProductoSearchResults[fabricacion.id].map((producto, index) => (
                                <button
                                  key={producto.id_servicio}
                                  className="w-full px-4 py-3 text-left hover:bg-black/5 transition-colors"
                                  style={{ color: colors.onSurface }}
                                  onClick={() => handleProductoSelectFabricacion(fabricacion.id, producto)}
                                >
                                  {producto.nombre}
                                </button>
                              ))
                            ) : (
                              <div className="px-4 py-3" style={{ color: colors.outline }}>
                                No se encontraron productos
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="col-span-4">
                      <label className="block text-sm font-medium mb-2" style={{ color: colors.outline }}>
                        Cantidad *
                      </label>
                      <input
                        type="text"
                        className="w-full rounded-lg px-4 py-3 border focus:outline-none focus:ring-2"
                        style={{ 
                          backgroundColor: colors.surface, 
                          color: colors.onSurface, 
                          borderColor: colors.outlineVariant
                        }}
                        placeholder="Cantidad"
                        value={fabricacion.cantidad_insumo}
                        onChange={(e) => {
                          const numericValue = handleNumericInput(e.target.value);
                          const cantidad = parseFloat(numericValue) || 0;
                          const stockActual = fabricacion.stock_actual || 0;
                          if (cantidad > stockActual) {
                            showToast({ type: 'warning', message: `La cantidad no puede exceder el stock disponible (${stockActual})` });
                            return;
                          }
                          updateFabricacion(fabricacion.id, 'cantidad_insumo', numericValue);
                          // Auto-crear nueva card si hay producto y cantidad
                          if (fabricacion.producto && cantidad > 0) {
                            const lastFabricacion = fabricaciones[fabricaciones.length - 1];
                            if (lastFabricacion.id === fabricacion.id) {
                              addNewFabricacion();
                            }
                          }
                        }}
                        disabled={isReadOnly}
                      />
                    </div>
                  </div>

                  {/* Stock Info */}
                  {fabricacion.producto && (
                    <div className="flex gap-4 text-sm mb-3">
                      <div>
                        <span style={{ color: colors.outline }}>Stock actual: </span>
                        <span style={{ color: colors.onSurface, fontWeight: '500' }}>{fabricacion.stock_actual}</span>
                      </div>
                      <div>
                        <span style={{ color: colors.outline }}>Stock restante: </span>
                        <span style={{ color: colors.onSurface, fontWeight: '500' }}>
                          {Math.max(0, fabricacion.stock_actual - (parseFloat(fabricacion.cantidad_insumo) || 0))}
                        </span>
                      </div>
                    </div>
                  )}

                </div>
              ))}

              {/* Botón para agregar otro insumo */}
              {!isReadOnly && (
                <button
                  className="w-full rounded-lg px-4 py-3 flex items-center justify-center gap-2 transition-colors mb-4"
                  style={{ 
                    backgroundColor: fabricaciones[fabricaciones.length - 1]?.producto !== null ? colors.primary : colors.outlineVariant,
                    color: fabricaciones[fabricaciones.length - 1]?.producto !== null ? '#fff' : colors.outline,
                    opacity: fabricaciones[fabricaciones.length - 1]?.producto !== null ? 1 : 0.5
                  }}
                  onClick={addNewFabricacion}
                  disabled={fabricaciones[fabricaciones.length - 1]?.producto === null}
                >
                  <Plus size={20} />
                  Agregar Insumo
                </button>
              )}

              {/* Info de cantidad de insumos */}
              {fabricaciones.length > 0 && (
                <div className="flex items-center gap-2 p-3 rounded-lg mb-4" style={{ backgroundColor: colors.primaryContainer }}>
                  <Info size={18} style={{ color: isDarkMode ? colors.primary : '#fff' }} />
                  <span className="text-sm" style={{ color: isDarkMode ? colors.primary : '#fff' }}>
                    {fabricaciones.filter(f => f.producto !== null).length} insumo{fabricaciones.filter(f => f.producto !== null).length !== 1 ? 's' : ''} agregado{fabricaciones.filter(f => f.producto !== null).length !== 1 ? 's' : ''}
                  </span>
                </div>
              )}

              {/* Financial Information Section - Fabricación Mode */}
              {getFabricacionFinancialInfo() && (
                <div 
                  className="rounded-2xl p-5 mb-4 border"
                  style={{ 
                    backgroundColor: isDarkMode ? 'rgba(30, 41, 59, 0.8)' : 'rgba(248, 250, 252, 0.8)', 
                    borderColor: isDarkMode ? 'rgba(148, 163, 184, 0.3)' : 'rgba(203, 213, 225, 0.5)' 
                  }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp size={20} style={{ color: colors.primary }} />
                    <h3 className="text-lg font-semibold" style={{ color: colors.onSurface }}>
                      Información Financiera
                    </h3>
                  </div>
                  
                  <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />
                  
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo Total Insumos CUP</p>
                      <p className="text-xl font-semibold" style={{ color: colors.primary }}>
                        ${(getFabricacionFinancialInfo()?.costoTotalCup || 0).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo Total Insumos USD</p>
                      <p className="text-xl font-semibold" style={{ color: colors.primary }}>
                        ${(getFabricacionFinancialInfo()?.costoTotalUsd || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <p className="text-sm mb-1" style={{ color: colors.outline }}>Ganancia Esperada CUP</p>
                      <div 
                        className="inline-block px-3 py-1 rounded-lg border"
                        style={{ 
                          backgroundColor: (getFabricacionFinancialInfo()?.gananciaCup || 0) >= 0 
                            ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                            : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                          borderColor: (getFabricacionFinancialInfo()?.gananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' 
                        }}
                      >
                        <p className="text-xl font-semibold" style={{ color: (getFabricacionFinancialInfo()?.gananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                          ${(getFabricacionFinancialInfo()?.gananciaCup || 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm mb-1" style={{ color: colors.outline }}>Ganancia Esperada USD</p>
                      <div 
                        className="inline-block px-3 py-1 rounded-lg border"
                        style={{ 
                          backgroundColor: (getFabricacionFinancialInfo()?.gananciaUsd || 0) >= 0 
                            ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                            : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                          borderColor: (getFabricacionFinancialInfo()?.gananciaUsd || 0) >= 0 ? '#4CAF50' : '#F44336' 
                        }}
                      >
                        <p className="text-xl font-semibold" style={{ color: (getFabricacionFinancialInfo()?.gananciaUsd || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                          ${(getFabricacionFinancialInfo()?.gananciaUsd || 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="h-px mb-4" style={{ backgroundColor: colors.outlineVariant }} />

                  <div>
                    <p className="text-sm mb-1" style={{ color: colors.outline }}>% Ganancia CUP y USD</p>
                    <div 
                      className="inline-block px-3 py-1 rounded-lg border"
                      style={{ 
                        backgroundColor: (getFabricacionFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 
                          ? (isDarkMode ? 'rgba(76, 175, 80, 0.2)' : 'rgba(76, 175, 80, 0.1)') 
                          : (isDarkMode ? 'rgba(244, 67, 54, 0.2)' : 'rgba(244, 67, 54, 0.1)'), 
                        borderColor: (getFabricacionFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' 
                      }}
                    >
                      <p className="text-xl font-semibold" style={{ color: (getFabricacionFinancialInfo()?.porcentajeGananciaCup || 0) >= 0 ? '#4CAF50' : '#F44336' }}>
                        {(getFabricacionFinancialInfo()?.porcentajeGananciaCup || 0).toFixed(2)}%
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 mt-6">
            {isViewMode && (
              <button
                className="flex-1 rounded-lg px-6 py-3 transition-colors font-medium flex items-center justify-center gap-2"
                style={{ backgroundColor: colors.primary, color: '#fff' }}
                onClick={() => router.push(`/entradas/form/${entradaId}?mode=edit`)}
              >
                <Edit size={20} />
                Editar
              </button>
            )}
            {!isViewMode && (
              <button
                className="flex-1 rounded-lg px-6 py-3 transition-colors font-medium"
                style={{ backgroundColor: colors.primary, color: '#fff' }}
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? 'Guardando...' : (isEditMode ? 'Actualizar' : 'Guardar')}
              </button>
            )}
            <button
              className="flex-1 rounded-lg px-6 py-3 transition-colors font-medium"
              style={{ backgroundColor: colors.outlineVariant, color: colors.outline }}
              onClick={() => router.back()}
            >
              {isViewMode ? 'Volver' : 'Cancelar'}
            </button>
          </div>
        </div>
      </div>

      {/* Cost Suggestion Modal */}
      {showCostSuggestionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
          <div className="rounded-2xl p-6 max-w-md w-full" style={{ backgroundColor: colors.surface }}>
            <div className="flex items-center gap-2 mb-4">
              <Info size={24} style={{ color: colors.primary }} />
              <h3 className="text-lg font-semibold" style={{ color: colors.onSurface }}>
                Sugerencia de Costo
              </h3>
            </div>
            
            <p className="mb-4" style={{ color: colors.onSurface }}>
              La fórmula de costo promedio ponderado sugiere los siguientes costos:
            </p>
            
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="p-3 rounded-lg" style={{ backgroundColor: colors.background }}>
                <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo CUP Actual</p>
                <p className="font-semibold" style={{ color: colors.onSurface }}>
                  ${(currentCosts as any)?.costo_cup?.toFixed(2) || '0.00'}
                </p>
              </div>
              <div className="p-3 rounded-lg" style={{ backgroundColor: colors.background }}>
                <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo CUP Sugerido</p>
                <p className="font-semibold" style={{ color: colors.primary }}>
                  ${(suggestedCosts as any)?.costo_cup?.toFixed(2) || '0.00'}
                </p>
              </div>
              <div className="p-3 rounded-lg" style={{ backgroundColor: colors.background }}>
                <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo USD Actual</p>
                <p className="font-semibold" style={{ color: colors.onSurface }}>
                  ${(currentCosts as any)?.costo_usd?.toFixed(2) || '0.00'}
                </p>
              </div>
              <div className="p-3 rounded-lg" style={{ backgroundColor: colors.background }}>
                <p className="text-sm mb-1" style={{ color: colors.outline }}>Costo USD Sugerido</p>
                <p className="font-semibold" style={{ color: colors.primary }}>
                  ${(suggestedCosts as any)?.costo_usd?.toFixed(2) || '0.00'}
                </p>
              </div>
            </div>
            
            <div className="flex gap-3">
              <button
                className="flex-1 rounded-lg px-4 py-3 transition-colors font-medium"
                style={{ backgroundColor: colors.outlineVariant, color: colors.outline }}
                onClick={handleKeepCurrentCosts}
              >
                Mantener Costos Actuales
              </button>
              <button
                className="flex-1 rounded-lg px-4 py-3 transition-colors font-medium"
                style={{ backgroundColor: colors.primary, color: '#fff' }}
                onClick={handleUseSuggestedCosts}
              >
                Usar Costos Sugeridos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Costos de Fabricación */}
      {showFabricacionCostModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="rounded-2xl p-6 max-w-md w-full shadow-2xl" style={{ backgroundColor: colors.surface }}>
            <div className="flex items-center justify-between mb-4" style={{ borderBottom: '1px solid ' + colors.outlineVariant, paddingBottom: '16px' }}>
              <h3 className="text-lg font-semibold" style={{ color: colors.onSurface }}>
                Costo de Fabricación
              </h3>
              <button
                onClick={() => setShowFabricacionCostModal(false)}
                className="p-1"
              >
                <X size={24} style={{ color: colors.onSurface }} />
              </button>
            </div>

            <p className="mb-4" style={{ color: colors.outline }}>
              ¿Desea modificar el precio de costo del producto en todo el sistema?
            </p>

            <div className="flex gap-3 mb-6">
              <button
                className="flex-1 rounded-lg px-4 py-3 transition-colors font-medium"
                style={{ 
                  backgroundColor: !modifyProductPrice ? colors.primary : colors.background, 
                  color: !modifyProductPrice ? '#fff' : colors.onSurface,
                  border: '1px solid ' + colors.outlineVariant
                }}
                onClick={() => {
                  setModifyProductPrice(false);
                  setFabricacionCostOption(null);
                }}
              >
                No
              </button>
              <button
                className="flex-1 rounded-lg px-4 py-3 transition-colors font-medium"
                style={{ 
                  backgroundColor: modifyProductPrice ? colors.primary : colors.background, 
                  color: modifyProductPrice ? '#fff' : colors.onSurface,
                  border: '1px solid ' + colors.outlineVariant
                }}
                onClick={() => {
                  setModifyProductPrice(true);
                  setFabricacionCostOption('formula');
                }}
              >
                Sí
              </button>
            </div>

            {modifyProductPrice && (
              <>
                <p className="mb-4" style={{ color: colors.outline }}>
                  ¿Desea actualizar el costo del producto "{formData.producto?.nombre || 'Producto'}"?
                </p>

                {/* Opción 1: Aplicar fórmula de costo promedio ponderado */}
                <button
                  className="w-full rounded-lg px-4 py-3 mb-3 flex items-center gap-3 transition-colors"
                  style={{ 
                    backgroundColor: colors.background, 
                    border: fabricacionCostOption === 'formula' ? '2px solid ' + colors.primary : '1px solid ' + colors.outlineVariant
                  }}
                  onClick={() => setFabricacionCostOption('formula')}
                >
                  <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ border: '2px solid ' + colors.outline }}>
                    {fabricacionCostOption === 'formula' && (
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.primary }} />
                    )}
                  </div>
                  <span style={{ color: colors.onSurface }}>
                    Aplicar fórmula de costo promedio ponderado
                  </span>
                </button>

                {fabricacionCostOption === 'formula' && (
                  <div className="p-4 rounded-lg mb-4" style={{ backgroundColor: colors.background, border: '1px solid ' + colors.outlineVariant }}>
                    <p className="text-sm font-semibold mb-3" style={{ color: colors.onSurface }}>
                      Costo calculado (fórmula de costo promedio ponderado)
                    </p>
                    <div className="flex justify-between mb-2">
                      <span style={{ color: colors.outline }}>Costo CUP (viejo):</span>
                      <span style={{ color: colors.outline }}>
                        ${(() => {
                          const productoTiendaCosto = formData.producto?.tiendas_servicio?.find(
                            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
                          );
                          const costo = parseFloat(productoTiendaCosto?.costo_cup) || 0;
                          return costo.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span style={{ color: colors.outline }}>Costo CUP (nuevo):</span>
                      <span style={{ color: colors.onSurface, fontWeight: '500' }}>
                        ${(() => {
                          const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
                          let costoTotalInsumosCup = 0;
                          validFabricaciones.forEach((f: any) => {
                            costoTotalInsumosCup += (parseFloat(f.cantidad_insumo) || 0) * (parseFloat(f.costo_insumo_cup) || 0);
                          });
                          const cantidadProducida = parseFloat(formData.cantidad_entrada) || 1;
                          const costoPorUnidadCupSumatoria = cantidadProducida > 0 ? costoTotalInsumosCup / cantidadProducida : 0;
                          return costoPorUnidadCupSumatoria.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span style={{ color: colors.outline }}>Costo USD (viejo):</span>
                      <span style={{ color: colors.outline }}>
                        ${(() => {
                          const productoTiendaCosto = formData.producto?.tiendas_servicio?.find(
                            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
                          );
                          const costo = parseFloat(productoTiendaCosto?.costo_usd) || 0;
                          return costo.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: colors.outline }}>Costo USD (nuevo):</span>
                      <span style={{ color: colors.onSurface, fontWeight: '500' }}>
                        ${(() => {
                          const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
                          let costoTotalInsumosUsd = 0;
                          validFabricaciones.forEach((f: any) => {
                            costoTotalInsumosUsd += (parseFloat(f.cantidad_insumo) || 0) * (parseFloat(f.costo_insumo_usd) || 0);
                          });
                          const cantidadProducida = parseFloat(formData.cantidad_entrada) || 1;
                          const costoPorUnidadUsdSumatoria = cantidadProducida > 0 ? costoTotalInsumosUsd / cantidadProducida : 0;
                          return costoPorUnidadUsdSumatoria.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <p className="text-xs mt-2" style={{ color: colors.outline }}>
                      * El costo final se calculará al guardar usando todas las entradas del producto
                    </p>
                  </div>
                )}

                {/* Opción 2: Asignar costo de esta entrada directamente */}
                <button
                  className="w-full rounded-lg px-4 py-3 mb-3 flex items-center gap-3 transition-colors"
                  style={{ 
                    backgroundColor: colors.background, 
                    border: fabricacionCostOption === 'sumatoria' ? '2px solid ' + colors.primary : '1px solid ' + colors.outlineVariant
                  }}
                  onClick={() => setFabricacionCostOption('sumatoria')}
                >
                  <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ border: '2px solid ' + colors.outline }}>
                    {fabricacionCostOption === 'sumatoria' && (
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.primary }} />
                    )}
                  </div>
                  <span style={{ color: colors.onSurface }}>
                    Asignar costo de esta entrada directamente al producto
                  </span>
                </button>

                {fabricacionCostOption === 'sumatoria' && (
                  <div className="p-4 rounded-lg mb-4" style={{ backgroundColor: colors.background, border: '1px solid ' + colors.outlineVariant }}>
                    <p className="text-sm font-semibold mb-3" style={{ color: colors.onSurface }}>
                      Costo calculado (sumatoria de insumos)
                    </p>
                    <div className="flex justify-between mb-2">
                      <span style={{ color: colors.outline }}>Costo CUP (viejo):</span>
                      <span style={{ color: colors.outline }}>
                        ${(() => {
                          const productoTiendaCosto = formData.producto?.tiendas_servicio?.find(
                            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
                          );
                          const costo = parseFloat(productoTiendaCosto?.costo_cup) || 0;
                          return costo.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span style={{ color: colors.outline }}>Costo CUP (nuevo):</span>
                      <span style={{ color: colors.onSurface, fontWeight: '500' }}>
                        ${(() => {
                          const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
                          let costoTotalCup = 0;
                          validFabricaciones.forEach((f: any) => {
                            costoTotalCup += (parseFloat(f.cantidad_insumo) || 0) * (parseFloat(f.costo_insumo_cup) || 0);
                          });
                          const cantidadProducida = parseFloat(formData.cantidad_entrada) || 1;
                          const costoPorUnidad = cantidadProducida > 0 ? costoTotalCup / cantidadProducida : 0;
                          return costoPorUnidad.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span style={{ color: colors.outline }}>Costo USD (viejo):</span>
                      <span style={{ color: colors.outline }}>
                        ${(() => {
                          const productoTiendaCosto = formData.producto?.tiendas_servicio?.find(
                            (ts: any) => ts.id_tienda === formData.tienda?.id_tienda
                          );
                          const costo = parseFloat(productoTiendaCosto?.costo_usd) || 0;
                          return costo.toFixed(2);
                        })()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: colors.outline }}>Costo USD (nuevo):</span>
                      <span style={{ color: colors.onSurface, fontWeight: '500' }}>
                        ${(() => {
                          const validFabricaciones = fabricaciones.filter(f => f.producto !== null);
                          let costoTotalUsd = 0;
                          validFabricaciones.forEach((f: any) => {
                            costoTotalUsd += (parseFloat(f.cantidad_insumo) || 0) * (parseFloat(f.costo_insumo_usd) || 0);
                          });
                          const cantidadProducida = parseFloat(formData.cantidad_entrada) || 1;
                          const costoPorUnidad = cantidadProducida > 0 ? costoTotalUsd / cantidadProducida : 0;
                          return costoPorUnidad.toFixed(2);
                        })()}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex gap-3 mt-6">
              <button
                className="flex-1 rounded-lg px-4 py-3 transition-colors font-medium"
                style={{ backgroundColor: colors.outlineVariant, color: colors.outline }}
                onClick={() => {
                  setShowFabricacionCostModal(false);
                  setModifyProductPrice(false);
                  setFabricacionCostOption(null);
                  setFabricacionManualCostCup('');
                  setFabricacionManualCostUsd('');
                }}
              >
                Cancelar
              </button>
              <button
                className="flex-1 rounded-lg px-4 py-3 transition-colors font-medium"
                style={{ backgroundColor: colors.primary, color: '#fff' }}
                onClick={() => {
                  if (modifyProductPrice && !fabricacionCostOption) {
                    showToast({ type: 'warning', message: 'Debe seleccionar una opción de costo' });
                    return;
                  }
                  setShowFabricacionCostModal(false);
                  executeSaveFabricacion();
                }}
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading Modal */}
      {isSaving && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="rounded-2xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center justify-center"
               style={{ backgroundColor: colors.surface }}>
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 mb-4" style={{ borderColor: colors.primary, borderTopColor: 'transparent' }}></div>
            <p className="text-lg font-medium" style={{ color: colors.onSurface }}>
              {isEditMode ? 'Actualizando entrada...' : 'Creando entrada...'}
            </p>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
