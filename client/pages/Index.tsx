import React, { useState, useRef, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Play, Square, Upload, Download, Home, MapPin, Car, Maximize2, Settings, Filter, Heart, ThumbsDown, ArrowUpDown, Archive, ListOrdered, Star, PiggyBank } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import * as XLSX from 'xlsx';
import { registerUser, loginUser, logoutUser, getCurrentUser, getAllUsers, addInvite, acceptInvite, addLikeForUser, addDislikeForUser, addMatchBetweenUsers, getUserById } from '@/lib/auth';

interface Property {
  id: string;
  nome: string;
  imagem: string;
  valor: string;
  m2: string;
  localizacao: string;
  link: string;
  quartos: string;
  garagem: string;
  site?: string;
  latitude?: number;
  longitude?: number;
  valorNumerico?: number;
  m2Numerico?: number;
  quartosNumerico?: number;
  garagemNumerico?: number;
  distancia?: number;
  tags?: string[];
}

interface UserLocation {
  address: string;
  latitude: number;
  longitude: number;
}

interface Filters {
  valorMin: string;
  valorMax: string;
  m2Min: number;
  m2Max: number;
  quartos: string[]; // allow multiple selections
  vagas: string[]; // allow multiple selections
  banhos: string[]; // allow multiple selections for bathrooms
  distanciaMax: number; // use large number (e.g. 1e9) to represent infinity
}

interface SortOption {
  field: 'valor' | 'distancia' | 'tamanho';
  direction: 'asc' | 'desc';
}

interface TouchPosition {
  x: number;
  y: number;
}

export default function Index() {
  const [isScrapingActive, setIsScrapingActive] = useState(false);
    const [properties, setProperties] = useState<Property[]>([]);
  const [filteredProperties, setFilteredProperties] = useState<Property[]>([]);
  const [likedProperties, setLikedProperties] = useState<Property[]>([]);
  const [dislikedProperties, setDislikedProperties] = useState<Property[]>([]);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(getCurrentUser());
  const [allUsers, setAllUsers] = useState<any[]>(getAllUsers());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login'|'register'>('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isSharedHouseOpen, setIsSharedHouseOpen] = useState(false);
  const [statusFilters, setStatusFilters] = useState({ naPlanta: true, emConstrucao: true, leilao: true });
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLikedModalOpen, setIsLikedModalOpen] = useState(false);
  const [isMatchModeOpen, setIsMatchModeOpen] = useState(false);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [selectedPropertyForTag, setSelectedPropertyForTag] = useState<Property | null>(null);
  const [newTagInput, setNewTagInput] = useState("");
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [tagSearchInput, setTagSearchInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>({ field: 'valor', direction: 'asc' });
  const [touchStart, setTouchStart] = useState<TouchPosition | null>(null);
  const [touchEnd, setTouchEnd] = useState<TouchPosition | null>(null);
  const [swipedCard, setSwipedCard] = useState<string | null>(null);
  const [dragX, setDragX] = useState(0);
  const dragStartX = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const INFINITE = 1e9;

  const [filters, setFilters] = useState<Filters>({
    valorMin: "",
    valorMax: "250000",
    m2Min: 0,
    m2Max: INFINITE,
    quartos: ["all"],
    vagas: ["all"],
    banhos: [],
    distanciaMax: INFINITE
  });

  // Ranking preferences (appear also on /ranking)
  const [prefTamanhoPriority, setPrefTamanhoPriority] = useState<number>(1);
  const [prefQuartosPriority, setPrefQuartosPriority] = useState<number>(2);
  const [prefBanheirosPriority, setPrefBanheirosPriority] = useState<number>(3);
  const [prefDistanciaPriority, setPrefDistanciaPriority] = useState<number>(4);

  const [prefTamanhoValue, setPrefTamanhoValue] = useState<number | null>(80);
  const [prefQuartosValue, setPrefQuartosValue] = useState<number | null>(2);
  const [prefBanheirosValue, setPrefBanheirosValue] = useState<number | null>(1);
  const [prefDistanciaValue, setPrefDistanciaValue] = useState<number | null>(10);
    const fileInputRef = useRef<HTMLInputElement>(null);

  // Function to calculate distance between two coordinates using Haversine formula
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Function to get coordinates from address using a geocoding service
  const geocodeAddress = async (address: string): Promise<{lat: number, lng: number} | null> => {
    try {
      // Using a free geocoding service (Nominatim)
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address + ', Brazil')}&limit=1`);
      const data = await response.json();
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        };
      }
    } catch (error) {
      console.error('Geocoding error:', error);
    }
    return null;
  };

  // Function to parse numeric values from strings
  const parseNumericValue = (valueStr: string): number => {
    return parseInt(valueStr.replace(/[^\d]/g, '')) || 0;
  };

      // Function to check if property link already exists
  const isDuplicateProperty = (newProperty: Property, existingProperties: Property[]): boolean => {
    return existingProperties.some(existing => existing.link === newProperty.link);
  };

  // Function to remove duplicates from property array based on link
  const removeDuplicateProperties = (properties: Property[]): Property[] => {
    const seen = new Set<string>();
    return properties.filter(property => {
      if (seen.has(property.link)) {
        return false;
      }
      seen.add(property.link);
      return true;
    });
  };

  // Function to enhance property with numeric values and distance
  const enhanceProperty = (property: Property): Property => {
    const enhanced = {
      ...property,
      valorNumerico: parseNumericValue(property.valor),
      m2Numerico: parseNumericValue(property.m2),
      quartosNumerico: parseNumericValue(property.quartos),
      garagemNumerico: parseNumericValue(property.garagem),
      banhosNumerico: parseNumericValue((property as any).banhos || (property as any).banheiros || '')
    };

    // Add mock coordinates for demonstration (in real app, these would come from geocoding)
    const locations = [
      { lat: -19.9191, lng: -43.9386 }, // Savassi
      { lat: -19.9245, lng: -43.9352 }, // Funcionários
      { lat: -19.8687, lng: -43.9653 }, // Santa Mônica
      { lat: -19.9167, lng: -43.9345 }, // Centro
      { lat: -19.8915, lng: -43.9401 }, // Castelo
      { lat: -19.9542, lng: -43.9542 }, // São Pedro
    ];
    const randomLocation = locations[Math.floor(Math.random() * locations.length)];
    enhanced.latitude = randomLocation.lat;
    enhanced.longitude = randomLocation.lng;

    // Calculate distance if user location is set
    if (userLocation) {
      enhanced.distancia = calculateDistance(
        userLocation.latitude,
        userLocation.longitude,
        enhanced.latitude,
        enhanced.longitude
      );
    }

    return enhanced;
  };

  // Ranking scoring helpers (used by preferences card)
  const computeWeights = () => {
    const map: Record<string, number> = {};
    map["tamanho"] = 5 - (prefTamanhoPriority || 0);
    map["quartos"] = 5 - (prefQuartosPriority || 0);
    map["banheiros"] = 5 - (prefBanheirosPriority || 0);
    map["distancia"] = 5 - (prefDistanciaPriority || 0);
    return map;
  };

  const computeScoreForProperty = (property: Property) => {
    const weights = computeWeights();
    let totalWeight = 0;
    let score = 0;

    // Tamanho
    if (prefTamanhoValue && prefTamanhoValue > 0) {
      const propM2 = parseNumericValue(property.m2);
      const w = weights["tamanho"] || 0;
      if (w > 0) {
        totalWeight += w;
        let s = 0;
        if (propM2 >= prefTamanhoValue) s = 1;
        else if (propM2 > 0) s = propM2 / prefTamanhoValue;
        score += s * w;
      }
    }

    // Quartos
    if (prefQuartosValue && prefQuartosValue > 0) {
      const propQ = parseNumericValue(property.quartos);
      const w = weights["quartos"] || 0;
      if (w > 0) {
        totalWeight += w;
        let s = 0;
        if (propQ >= prefQuartosValue) s = 1;
        else if (propQ > 0) s = propQ / prefQuartosValue;
        score += s * w;
      }
    }

    // Banheiros
    if (prefBanheirosValue && prefBanheirosValue > 0) {
      const propB = parseNumericValue((property as any).banhos || (property as any).banheiros || property.banhos || "");
      const w = weights["banheiros"] || 0;
      if (w > 0) {
        totalWeight += w;
        let s = 0;
        if (propB >= prefBanheirosValue) s = 1;
        else if (propB > 0) s = propB / prefBanheirosValue;
        score += s * w;
      }
    }

    // Distancia (lower better)
    if (prefDistanciaValue != null && prefDistanciaValue >= 0) {
      const propD = property.distancia ?? 0;
      const w = weights["distancia"] || 0;
      if (w > 0) {
        totalWeight += w;
        let s = 0;
        if (propD <= prefDistanciaValue) s = 1;
        else if (prefDistanciaValue > 0) {
          const diff = propD - prefDistanciaValue;
          s = Math.max(0, 1 - diff / Math.max(prefDistanciaValue, 1));
        }
        score += s * w;
      }
    }

    if (totalWeight === 0) return 0;
    return score / totalWeight;
  };

  const calculateBestMatchFromIndex = () => {
    try {
      const cur = getCurrentUser();
      const suffix = cur?.id ?? 'guest';

      if (!likedProperties || likedProperties.length === 0) {
        toast.info('Nenhum imóvel curtido para ranquear');
        return;
      }

      const scored = likedProperties.map(p => {
        const enhanced = enhanceProperty(p);
        return { item: enhanced, score: computeScoreForProperty(enhanced) };
      });

      scored.sort((a, b) => b.score - a.score);
      const orderedIds = scored.map(s => s.item.id);
      localStorage.setItem(`propertyRankingOrder_${suffix}`, JSON.stringify(orderedIds));
      toast.success('Melhor imóvel calculado e ordem salva. Abra o Ranking para ver o destaque.');
    } catch (e) {
      console.error(e);
      toast.error('Erro ao calcular melhor imóvel');
    }
  };

    // Filter properties based on current filters
  const applyFilters = (propertiesToFilter: Property[]) => {
    return propertiesToFilter.filter(property => {
      const enhanced = enhanceProperty(property);

      // Price filter
      const valorMin = filters.valorMin ? parseInt(filters.valorMin.replace(/[^\d]/g, '')) : 0;
      const valorMax = filters.valorMax ? parseInt(filters.valorMax.replace(/[^\d]/g, '')) : Infinity;
      if (enhanced.valorNumerico < valorMin || enhanced.valorNumerico > valorMax) {
        return false;
      }

      // Size filter
      if (enhanced.m2Numerico < filters.m2Min || enhanced.m2Numerico > filters.m2Max) {
        return false;
      }

      // Rooms filter (support multiple selections)
      try {
        if (!filters.quartos.includes('all')) {
          const allowed = filters.quartos.map(q => q === '5+' ? 5 : parseInt(q));
          const val = enhanced.quartosNumerico || 0;
          const match = allowed.some(a => (a === 5 ? val >= 5 : val === a));
          if (!match) return false;
        }
      } catch (e) { /* ignore */ }

      // Parking filter (multi)
      try {
        if (!filters.vagas.includes('all')) {
          const allowed = filters.vagas.map(v => v === '4+' ? 4 : parseInt(v));
          const val = enhanced.garagemNumerico || 0;
          const match = allowed.some(a => (a === 4 ? val >= 4 : val === a));
          if (!match) return false;
        }
      } catch (e) {}

      // Bathrooms filter (multi)
      try {
        if (filters.banhos && filters.banhos.length > 0) {
          const allowed = filters.banhos.map(b => b === '4+' ? 4 : parseInt(b));
          const rawBanhos = (enhanced as any).banhos || (enhanced as any).banheiros || (enhanced as any).banho || '';
          const val = (enhanced as any).banhosNumerico || (rawBanhos ? parseNumericValue(String(rawBanhos)) : 0);
          // If property's bathrooms info is missing, treat as 0
          const matchBathrooms = allowed.some(a => (a === 4 ? val >= 4 : val === a));
          if (!matchBathrooms) return false;
        }
      } catch (e) {}

      // Distance filter (support infinite)
      try {
        if (userLocation && enhanced.distancia != null) {
          if (filters.distanciaMax < INFINITE && enhanced.distancia > filters.distanciaMax) {
            return false;
          }
        }
      } catch (e) {}

      // Status filters (na planta, em construção, leilão)
      try {
        const tags = (enhanced.tags || []).map(t => String(t).toLowerCase());
        const na = tags.some(t => t.includes('na planta') || t.includes('naplanta'));
        const em = tags.some(t => t.includes('constru') || t.includes('em construção') || t.includes('em_construcao'));
        const le = tags.some(t => t.includes('leil') || t.includes('leilão') || t.includes('leilao'));

        const selectedCount = (statusFilters.naPlanta?1:0) + (statusFilters.emConstrucao?1:0) + (statusFilters.leilao?1:0);
        const allSelected = selectedCount === 3;
        // If none selected, do not filter by status; if all selected, do not filter; otherwise require a match
        if (!allSelected && selectedCount > 0) {
          const matches = (statusFilters.naPlanta && na) || (statusFilters.emConstrucao && em) || (statusFilters.leilao && le);
          if (!matches) return false;
        }
      } catch (e) {
        // ignore
      }

      return true;
    });
  };

      // Update filtered properties when properties or filters change
  useEffect(() => {
    // First deduplicate the properties
    const deduplicatedProperties = removeDuplicateProperties(properties);

    // If duplicates were found, update the state
    if (deduplicatedProperties.length !== properties.length) {
      setProperties(deduplicatedProperties);
      return; // Exit early, will trigger this useEffect again with deduplicated data
    }

    // Use raw properties and let applyFilters enhance each property (avoid double-enhance side-effects)
    const filtered = applyFilters(properties);
    const sorted = sortProperties(filtered);
    setFilteredProperties(sorted);
  }, [properties, filters, userLocation, sortOption]);

  // Tag helpers: store tags inside properties state (and optionally persist to localStorage)
  const saveTagsForProperty = (propertyId: string, tags: string[]) => {
    setProperties(prev => prev.map(p => p.id === propertyId ? { ...p, tags } : p));
    try {
      // persist minimal tag map
      const tagMap = JSON.parse(localStorage.getItem('propertyTags') || '{}');
      tagMap[propertyId] = tags;
      localStorage.setItem('propertyTags', JSON.stringify(tagMap));
    } catch (e) {}
  };

  // initialize tags from localStorage on mount
  useEffect(() => {
    try {
      const tagMap = JSON.parse(localStorage.getItem('propertyTags') || '{}');
      if (tagMap && typeof tagMap === 'object') {
        setProperties(prev => prev.map(p => ({ ...p, tags: tagMap[p.id] || p.tags || [] })));
      }
    } catch (e) {}
  }, []);

  const handleSaveLocation = async () => {
    if (!locationInput.trim()) {
      toast.error("Por favor, insira um endereço válido");
      return;
    }

    toast.info("Buscando coordenadas do endereço...");
    const coords = await geocodeAddress(locationInput);

    if (coords) {
      const newLocation: UserLocation = {
        address: locationInput,
        latitude: coords.lat,
        longitude: coords.lng
      };
      setUserLocation(newLocation);
      localStorage.setItem('userLocation', JSON.stringify(newLocation));
      setIsSettingsOpen(false);
      toast.success("Localização salva com sucesso!");
    } else {
      toast.error("Não foi possível encontrar as coordenadas para este endereço");
    }
  };

    // Swipe handling functions
  const handleTouchStart = (e: React.TouchEvent, propertyId: string) => {
    setTouchStart({
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    });
  };

  const handleTouchMove = (e: React.TouchEvent, propertyId: string) => {
    setTouchEnd({
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    });
  };

  const handleTouchEnd = (propertyId: string) => {
    if (!touchStart || !touchEnd) return;

    const distanceX = touchStart.x - touchEnd.x;
    const distanceY = touchStart.y - touchEnd.y;
    const isLeftSwipe = distanceX > 50;
    const isRightSwipe = distanceX < -50;
    const isVerticalSwipe = Math.abs(distanceY) > Math.abs(distanceX);

    if (!isVerticalSwipe) {
      if (isLeftSwipe) {
        handleDislike(propertyId);
      } else if (isRightSwipe) {
        handleLike(propertyId);
      }
    }

    setTouchStart(null);
    setTouchEnd(null);
  };

    const handleLike = (propertyId: string) => {
    const property = properties.find(p => p.id === propertyId);
    if (!property) return;

    setSwipedCard(propertyId);
    setTimeout(() => {
      setProperties(prev => prev.filter(p => p.id !== propertyId));

      const cur = getCurrentUser();
      if (cur) {
        const createdMatches = addLikeForUser(cur.id, property);
        // update local state
        const updatedUser = getCurrentUser();
        setLikedProperties(updatedUser?.likedProperties || []);

        if (createdMatches && createdMatches.length > 0) {
          for (const rmId of createdMatches) {
            const other = getUserById(rmId);
            if (other) toast.success(`Deu match com ${other.username} em ${property.nome}!`);
          }
          // navigate to Matches page when a match is created
          try { navigate('/matches'); } catch (e) { console.error('Navigation failed', e); }
        }
      } else {
        setLikedProperties(prev => {
          if (!isDuplicateProperty(property, prev)) {
            const updated = [...prev, property];
            localStorage.setItem('likedProperties', JSON.stringify(updated));
            return updated;
          }
          return prev;
        });
      }

      setSwipedCard(null);
    }, 300);
  };

  const handleDislike = (propertyId: string) => {
    const property = properties.find(p => p.id === propertyId);
    if (!property) return;

    setSwipedCard(propertyId);
    setTimeout(() => {
      setProperties(prev => prev.filter(p => p.id !== propertyId));

      const cur = getCurrentUser();
      if (cur) {
        addDislikeForUser(cur.id, property);
        const updatedUser = getCurrentUser();
        setDislikedProperties(updatedUser?.dislikedProperties || []);
      } else {
        setDislikedProperties(prev => {
          if (!isDuplicateProperty(property, prev)) {
            const updated = [...prev, property];
            localStorage.setItem('dislikedProperties', JSON.stringify(updated));
            return updated;
          }
          return prev;
        });
      }

      setSwipedCard(null);
    }, 300);
  };

  // Sorting function
  const sortProperties = (propertiesToSort: Property[]): Property[] => {
    return [...propertiesToSort].sort((a, b) => {
      let aValue: number, bValue: number;

      switch (sortOption.field) {
        case 'valor':
          aValue = a.valorNumerico || 0;
          bValue = b.valorNumerico || 0;
          break;
        case 'distancia':
          aValue = a.distancia || 999;
          bValue = b.distancia || 999;
          break;
        case 'tamanho':
          aValue = a.m2Numerico || 0;
          bValue = b.m2Numerico || 0;
          break;
        default:
          return 0;
      }

      return sortOption.direction === 'asc' ? aValue - bValue : bValue - aValue;
    });
  };

    // Load user location and liked/disliked properties from localStorage on component mount
  useEffect(() => {
    const savedLocation = localStorage.getItem('userLocation');

    if (savedLocation) {
      try {
        setUserLocation(JSON.parse(savedLocation));
      } catch (error) {
        console.error('Error loading saved location:', error);
      }
    }

    // Load auth users and current user
    setAllUsers(getAllUsers());
    setCurrentUser(getCurrentUser());

    // Load liked/disliked depending on current user
    const cur = getCurrentUser();
    if (cur) {
      setLikedProperties(cur.likedProperties || []);
      setDislikedProperties(cur.dislikedProperties || []);
    } else {
      const savedLiked = localStorage.getItem('likedProperties');
      const savedDisliked = localStorage.getItem('dislikedProperties');
      if (savedLiked) {
        try {
          const likedData = JSON.parse(savedLiked);
          const deduplicatedLiked = removeDuplicateProperties(likedData);
          setLikedProperties(deduplicatedLiked);
          if (deduplicatedLiked.length !== likedData.length) {
            localStorage.setItem('likedProperties', JSON.stringify(deduplicatedLiked));
            console.log(`Removed ${likedData.length - deduplicatedLiked.length} duplicate liked properties`);
          }
        } catch (error) { console.error('Error loading liked properties:', error); }
      }
      if (savedDisliked) {
        try {
          const dislikedData = JSON.parse(savedDisliked);
          const deduplicatedDisliked = removeDuplicateProperties(dislikedData);
          setDislikedProperties(deduplicatedDisliked);
          if (deduplicatedDisliked.length !== dislikedData.length) {
            localStorage.setItem('dislikedProperties', JSON.stringify(deduplicatedDisliked));
            console.log(`Removed ${dislikedData.length - deduplicatedDisliked.length} duplicate disliked properties`);
          }
        } catch (error) { console.error('Error loading disliked properties:', error); }
      }
    }
  }, []);

  const navigate = useNavigate();

  useEffect(() => { if (isMatchModeOpen) setCurrentMatchIndex(0); }, [isMatchModeOpen]);

  const [selectedSites, setSelectedSites] = useState({
    netimoveis: false,
    casamineira: false,
    imovelweb: false,
    zapimoveis: false,
    vivareal: false,
    olx: false,
    quintoandar: false,
    loft: false,
    chavesnamao: false,
  });
  const [cidadeScraping, setCidadeScraping] = useState("Belo Horizonte");
  const [bairroScraping, setBairroScraping] = useState("");
  const [tipoImovel, setTipoImovel] = useState<string>("apartamentos");

  const sanitizeImageUrl = (url?: string) => {
    if (!url || url.trim().length === 0) return "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop";
    if (url.startsWith("http:")) return url.replace(/^http:/, "https:");
    if (url.startsWith("//")) return `https:${url}`;
    return url;
  };

  const handleStartScraping = async () => {
    try {
      setIsScrapingActive(true);
      toast.info("Iniciando scraping com Python...");

      const getApiBase = () => {
        // runtime overrides: window.__API_BASE or localStorage 'API_BASE' take precedence
        // fallback to build-time VITE_API_BASE
        try {
          const win: any = window as any;
          if (win && win.__API_BASE) return win.__API_BASE.replace(/\/$/, '');
        } catch {}
        try {
          const stored = localStorage.getItem('API_BASE');
          if (stored) return stored.replace(/\/$/, '');
        } catch {}
        return (import.meta as any).env?.VITE_API_BASE || '';
      };

      const API_BASE = getApiBase() || (typeof window !== 'undefined' ? window.location.origin.replace(/\/$/, '') : '');
      if (!API_BASE) {
        throw new Error('API base is not configured. Set VITE_API_BASE at build-time or window.__API_BASE/localStorage["API_BASE"] at runtime to point to the backend. Alternatively ensure window.location.origin is correct.');
      }

      const FINAL_API_BASE = API_BASE;

      const response = await fetch(`${FINAL_API_BASE}/api/scrape`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sites: selectedSites,
          filtros: {
            quartos: filters.quartos.includes('all') ? '' : filters.quartos.join(','),
            valorMax: filters.valorMax,
            valorMin: filters.valorMin,
            areaMin: String(filters.m2Min || ''),
            areaMax: String(filters.m2Max >= INFINITE ? '' : (filters.m2Max || '')),
            vagas: filters.vagas.includes('all') ? '' : filters.vagas.join(','),
            banhos: filters.banhos.includes('all') ? '' : filters.banhos.join(','),
            cidade: cidadeScraping,
            tipo_imovel: tipoImovel === 'indiferente' ? '' : tipoImovel,
            endereco: bairroScraping ? `${bairroScraping}, ${cidadeScraping}` : cidadeScraping,
          }
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err?.error || `Falha ao iniciar scraping (HTTP ${response.status})`);
      }
      const { results } = await response.json();

      if (Array.isArray(results)) {
        const normalized: Property[] = results.map((row: any, index: number) => {
          let site = row.site || "";
          if (!site && row.link) {
            try { site = new URL(row.link).hostname.replace(/^www\./, ""); } catch {}
          }
          return {
            id: row.id || `scraped-${Date.now()}-${index}`,
            nome: row.nome || `Imóvel ${index + 1}`,
            imagem: sanitizeImageUrl(row.imagem),
            valor: row.valor || "R$ 0",
            m2: row.m2 || "0 m²",
            localizacao: row.localizacao || "",
            link: row.link || "#",
            quartos: row.quartos || "",
            garagem: row.garagem || "0",
            banhos: row.banhos || row.banheiros || "",
            site,
          };
        });

        setProperties(prev => {
          const merged = [...prev];
          for (const p of normalized) {
            if (!isDuplicateProperty(p, merged)) merged.push(p);
          }
          return merged;
        });
        toast.success(`${results.length} imóveis coletados!`);
      } else {
        toast.info("Nenhum resultado retornado.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Erro ao executar scraping");
      console.error(e);
    } finally {
      setIsScrapingActive(false);
    }
  };

  const handleStartScrapingStream = async () => {
    try {
      setIsScrapingActive(true);
      toast.info("Iniciando scraping (stream)...");

      const API_BASE = (() => {
        try { const win: any = window as any; if (win && win.__API_BASE) return win.__API_BASE.replace(/\/$/, ''); } catch {}
        try { const stored = localStorage.getItem('API_BASE'); if (stored) return stored.replace(/\/$/, ''); } catch {}
        return (import.meta as any).env?.VITE_API_BASE || '';
      })();

      const API_BASE_WITH_FALLBACK = API_BASE || (typeof window !== 'undefined' ? window.location.origin.replace(/\/$/, '') : '');

      if (!API_BASE_WITH_FALLBACK) {
        throw new Error('API base is not configured. Set VITE_API_BASE at build-time or window.__API_BASE/localStorage["API_BASE"] at runtime to point to the backend. Alternatively ensure window.location.origin is correct.');
      }

      const FINAL_API_BASE = API_BASE_WITH_FALLBACK;

      const response = await fetch(`${FINAL_API_BASE}/api/scrape-stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sites: selectedSites,
          filtros: {
            quartos: filters.quartos.includes('all') ? '' : filters.quartos.join(','),
            valorMax: filters.valorMax,
            valorMin: filters.valorMin,
            areaMin: String(filters.m2Min || ''),
            areaMax: String(filters.m2Max >= INFINITE ? '' : (filters.m2Max || '')),
            vagas: filters.vagas.includes('all') ? '' : filters.vagas.join(','),
            banhos: filters.banhos.includes('all') ? '' : filters.banhos.join(','),
            cidade: cidadeScraping,
            tipo_imovel: tipoImovel === 'indiferente' ? '' : tipoImovel,
            endereco: bairroScraping ? `${bairroScraping}, ${cidadeScraping}` : cidadeScraping,
          }
        })
      });

      if (!response.ok) {
        let txt = null;
        try { txt = await response.text(); } catch (e) { /* ignore */ }
        throw new Error(`Falha ao iniciar scraping em stream (HTTP ${response.status})${txt ? ': ' + txt : ''}`);
      }

      if (!response.body) {
        throw new Error(`Falha ao iniciar scraping em stream: corpo da resposta indisponível`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let total = 0;

      const pushProps = (rows: any[]) => {
        const normalized: Property[] = rows.map((row: any) => {
          let site = row.site || "";
          if (!site && row.link) {
            try { site = new URL(row.link).hostname.replace(/^www\./, ""); } catch {}
          }
          return {
            id: row.id || `scraped-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            nome: row.nome || `Imóvel`,
            imagem: sanitizeImageUrl(row.imagem),
            valor: row.valor || "R$ 0",
            m2: row.m2 || "0 m²",
            localizacao: row.localizacao || "",
            link: row.link || "#",
            quartos: row.quartos || "",
            garagem: row.garagem || "0",
            banhos: row.banhos || row.banheiros || "",
            site,
          };
        });
        setProperties(prev => {
          const merged = [...prev];
          for (const p of normalized) {
            if (!isDuplicateProperty(p, merged)) {
              merged.push(p);
              total++;
            }
          }
          return merged;
        });
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          try {
            const parsed = JSON.parse(line);
            if (Array.isArray(parsed)) {
              pushProps(parsed);
            } else if (parsed && Array.isArray(parsed.results)) {
              pushProps(parsed.results);
            } else if (parsed && (parsed.nome || parsed.link || parsed.valor)) {
              pushProps([parsed]);
            } else if (parsed && (parsed as any).error) {
              toast.error((parsed as any).error);
            }
          } catch {
            // ignore non-JSON lines
          }
        }
      }

      const tail = buffer.trim();
      if (tail) {
        try {
          const parsedTail = JSON.parse(tail);
          if (Array.isArray(parsedTail)) pushProps(parsedTail);
        } catch {}
      }

      if (total > 0) {
        toast.success(`${total} imóveis coletados!`);
      } else {
        toast.info("Nenhum resultado retornado.");
      }
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Erro ao executar scraping em stream - usando modo padrão");
      await handleStartScraping();
    } finally {
      setIsScrapingActive(false);
    }
  };

  const handleStopScraping = () => {
    setIsScrapingActive(false);
    toast.info("Scraping pausado.");
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];
          
          // Convert Excel data to our Property interface
          const importedProperties: Property[] = jsonData.map((row, index) => ({
            id: `imported-${Date.now()}-${index}`,
            nome: row.Nome || row.nome || `Im��vel Importado ${index + 1}`,
            imagem: row.Imagem || row.imagem || "https://cdn.builder.io/api/v1/image/assets%2FTEMP%2Fdefault-house",
            valor: row.Valor || row.valor || "R$ 0",
            m2: row["M²"] || row.m2 || "0 m²",
            localizacao: row["Localização"] || row.localizacao || "Localização não informada",
            link: row.Link || row.link || "#",
            quartos: row.Quartos || row.quartos || "0 quartos",
            garagem: row.Garagem || row.garagem || "0"
          }));
          
                    // Filter out duplicates based on link
          setProperties(prev => {
            const newProperties = importedProperties.filter(newProp =>
              !isDuplicateProperty(newProp, prev)
            );

            const duplicatesCount = importedProperties.length - newProperties.length;

            if (duplicatesCount > 0) {
              toast.info(`${newProperties.length} novos imóveis importados, ${duplicatesCount} duplicatas ignoradas`);
            } else {
              toast.success(`${newProperties.length} imóveis importados do arquivo ${file.name}!`);
            }

            return [...prev, ...newProperties];
          });
        } catch (error) {
          toast.error("Erro ao processar o arquivo Excel. Verifique o formato.");
          console.error("Error parsing Excel file:", error);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      toast.error("Por favor, selecione um arquivo Excel (.xlsx ou .xls)");
    }
    
    // Reset input value
    if (event.target) {
      event.target.value = '';
    }
  };

  const handleExportData = () => {
    // Create worksheet from properties data
    const exportData = properties.map(property => ({
      Nome: property.nome,
      Imagem: property.imagem,
      Valor: property.valor,
      "M²": property.m2,
      "Localização": property.localizacao,
      Link: property.link,
      Quartos: property.quartos,
      Garagem: property.garagem
    }));
    
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Imóveis");
    
    // Generate Excel file and download
    XLSX.writeFile(workbook, `imoveis_export_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success("Dados exportados para Excel com sucesso!");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="container mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Home className="h-6 w-6 text-white" />
              </div>
              <div>
                                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Melhor Casa</h1>
                <p className="text-sm text-gray-600 hidden sm:block">Ferramenta elegante para coleta de imóveis</p>
              </div>
            </div>
            
                                    <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
              <Link to="/dislikes">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 flex-1 sm:flex-none"
                >
                  <ThumbsDown className="h-4 w-4" />
                  <span className="hidden sm:inline">Rejeitadas</span>

                  {dislikedProperties.length > 0 && (
                    <Badge variant="destructive" className="ml-1 text-xs">
                      {dislikedProperties.length}
                    </Badge>
                  )}
                </Button>
              </Link>

              <Dialog open={isLikedModalOpen} onOpenChange={setIsLikedModalOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 flex-1 sm:flex-none"
                  >
                    <Heart className="h-4 w-4" />
                    <span className="hidden sm:inline">Curtidas</span>

                    {likedProperties.length > 0 && (
                      <Badge variant="secondary" className="ml-1 text-xs">
                        {likedProperties.length}
                      </Badge>
                    )}
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-4xl max-h-[80vh] overflow-hidden">
                  <DialogHeader>
                    <DialogTitle>Casas Curtidas ❤️</DialogTitle>
                  </DialogHeader>
                  <div className="overflow-y-auto max-h-[60vh] space-y-4">
                    {likedProperties.length === 0 ? (
                      <div className="text-center py-8">
                        <Heart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">Nenhuma casa curtida ainda</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {likedProperties.map((property) => (
                          <Card key={property.id} className="overflow-hidden">
                            <div className="relative">
                              <img
                                src={property.imagem || "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop"}
                                alt={property.nome}
                                className="w-full h-32 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop";
                                }}
                              />
                            </div>
                            <CardContent className="p-4">
                              <h4 className="font-semibold text-sm mb-2 line-clamp-1">{property.nome}</h4>
                              <p className="text-lg font-bold text-green-600 mb-2">{property.valor}</p>
                              <div className="flex gap-1 mb-3">
                                <Badge variant="secondary" className="text-xs">{property.m2}</Badge>
                                <Badge variant="secondary" className="text-xs">{property.quartos}</Badge>
                                <Badge variant="secondary" className="text-xs">{property.garagem} vagas</Badge>
                              </div>
                              <Button
                                size="sm"
                                onClick={() => window.open(property.link, '_blank')}
                                className="w-full"
                              >
                                Ver Detalhes
                              </Button>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>

              <Link to="/leilao">
                <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-none">
                  <Archive className="h-4 w-4" />
                  <span className="hidden sm:inline">Leilão</span>
                </Button>
              </Link>

              <Link to="/matches">
                <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-none">
                  <Heart className="h-4 w-4" />
                  <span className="hidden sm:inline">Matches</span>
                </Button>
              </Link>

              <Link to="/ranking">
                <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-none">
                  <ListOrdered className="h-4 w-4" />
                  <span className="hidden sm:inline">Ranking</span>

                  {likedProperties.length > 0 && (
                    <Badge variant="outline" className="ml-1 text-xs">
                      {likedProperties.length}
                    </Badge>
                  )}
                </Button>
              </Link>

              <Link to="/cofrinho">
                <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-none">
                  <PiggyBank className="h-4 w-4" />
                  <span className="hidden sm:inline">Cofrinho</span>
                </Button>
              </Link>

              <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-none" onClick={() => setIsMatchModeOpen(true)}>
                <Maximize2 className="h-4 w-4" />
                <span className="hidden sm:inline">Modo Match</span>
              </Button>

              <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 flex-1 sm:flex-none"
                  >
                    <Settings className="h-4 w-4" />
                    <span className="hidden sm:inline">Configurações</span>
                    <span className="sm:hidden">Config</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Configurações de Localização</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="location">Minha Localização</Label>
                      <Input
                        id="location"
                        placeholder="Ex: Rua das Flores, 123, Savassi, Belo Horizonte - MG"
                        value={locationInput}
                        onChange={(e) => setLocationInput(e.target.value)}
                      />
                      {userLocation && (
                        <p className="text-sm text-gray-600">
                          Localização atual: {userLocation.address}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-3">
                      <Button onClick={handleSaveLocation} className="flex-1">
                        Salvar Localização
                      </Button>
                      <Button variant="outline" onClick={() => setIsSettingsOpen(false)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2 flex-1 sm:flex-none"
              >
                <Upload className="h-4 w-4" />
                <span className="hidden sm:inline">Importar Excel</span>
                <span className="sm:hidden">Import</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportData}
                className="gap-2 flex-1 sm:flex-none"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Exportar Dados</span>
                <span className="sm:hidden">Export</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  try {
                    const users = localStorage.getItem('app_users_v1') || '[]';
                    const blob = new Blob([users], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'users.json';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                    toast.success('Exportado users.json');
                  } catch (e) { toast.error('Falha ao exportar usuários'); }
                }}
                className="gap-2"
              >
                Exportar Usuários
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Match Mode Dialog */}
      <Dialog open={isMatchModeOpen} onOpenChange={setIsMatchModeOpen}>
        <DialogContent className="w-full max-w-5xl h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Modo Match</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col md:flex-row h-full">
            <div className="flex-1 flex items-center justify-center">
              {filteredProperties.length === 0 && (
                <div className="text-center">
                  <p className="text-gray-600">Nenhum imóvel disponível para dar match com os filtros atuais.</p>
                  <p className="text-sm text-gray-500 mt-2">Tente ajustar os filtros (ou ative "Sem limite" em Tamanho/Distância). Temos {properties.length} imóveis disponíveis.</p>
                </div>
              )}

              {filteredProperties.length > 0 && currentMatchIndex >= filteredProperties.length && (
                <div className="text-center">
                  <p className="text-gray-600">Você terminou todos os imóveis.</p>
                </div>
              )}

              {filteredProperties.length > 0 && currentMatchIndex < filteredProperties.length && (
                <div className="relative w-full md:max-w-md h-[60vh]">
                  {filteredProperties.slice(currentMatchIndex, currentMatchIndex + 3).map((prop, idx) => {
                    const zIndex = 100 - idx;
                    const top = idx * 8;
                    const isTop = idx === 0;
                    return (
                      <div key={prop.id} className="absolute left-0 right-0 mx-auto" style={{ top: `${top}px`, zIndex }}>
                        <div
                          onPointerDown={isTop ? (e: any) => { dragStartX.current = e.clientX; setIsDragging(true); } : undefined}
                          onPointerMove={isTop ? (e: any) => { if (!isDragging) return; const dx = e.clientX - (dragStartX.current || 0); setDragX(dx); } : undefined}
                          onPointerUp={isTop ? (e: any) => { setIsDragging(false); const dx = dragX; if (dx > 120) { handleLike(prop.id); setCurrentMatchIndex(prev => Math.min(filteredProperties.length, prev + 1)); } else if (dx < -120) { handleDislike(prop.id); setCurrentMatchIndex(prev => Math.min(filteredProperties.length, prev + 1)); } setDragX(0); dragStartX.current = null; } : undefined}
                          onClick={isTop ? (e: any) => { if (Math.abs(dragX) < 10 && prop.link) window.open(prop.link, '_blank'); } : undefined}
                          style={{ transform: `translateX(${isTop ? Math.max(-300, Math.min(300, dragX)) : 0}px) rotate(${isTop ? dragX / 20 : 0}deg)`, transition: isDragging && isTop ? 'none' : 'transform 200ms ease' }}
                          className="bg-white rounded-lg shadow-lg overflow-hidden max-w-full w-full"
                        >
                          <img src={prop.imagem || 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800&h=600&fit=crop'} alt={prop.nome} className="w-full h-48 sm:h-56 md:h-64 object-cover" />
                          <div className="p-4">
                            <h3 className="font-bold text-lg">{prop.nome}</h3>
                            <p className="text-green-600 font-bold">{prop.valor}</p>
                            <p className="text-sm text-gray-600">{prop.localizacao}</p>

                            <div className="flex flex-wrap gap-2 mt-3 items-center text-sm text-gray-700">
                              <span className="px-2 py-1 bg-gray-100 rounded">{prop.m2 || (prop.m2Numerico ? `${prop.m2Numerico} m²` : '—')}</span>
                              <span className="px-2 py-1 bg-gray-100 rounded">{prop.quartos || (prop.quartosNumerico ? `${prop.quartosNumerico} quartos` : '—')}</span>
                              <span className="px-2 py-1 bg-gray-100 rounded">{prop.garagem || (prop.garagemNumerico ? `${prop.garagemNumerico} vagas` : '—')}</span>
                              <span className="px-2 py-1 bg-gray-100 rounded">{(prop as any).banhos || (prop as any).banheiros || ((prop as any).banhosNumerico ? `${(prop as any).banhosNumerico} banheiros` : '—')}</span>
                            </div>

                            <div className="flex flex-wrap gap-2 mt-2">
                              {(prop.tags || []).map((t: string) => (
                                <span key={t} className="text-xs bg-gray-200 px-2 py-1 rounded-full">{t}</span>
                              ))}
                              <button className="text-xs text-blue-600 ml-2" onClick={(e) => { e.stopPropagation(); setSelectedPropertyForTag(prop); setIsTagModalOpen(true); }}>Editar tags</button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="w-full md:w-80 p-4 flex flex-col gap-4">
              <div className="flex-1">
                <h4 className="text-lg font-semibold">Instruções</h4>
                <p className="text-sm text-gray-600">Deslize para a esquerda para rejeitar, para a direita para curtir. Use os botões abaixo para controlar.</p>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => {
                  // dislike
                  const prop = filteredProperties[currentMatchIndex];
                  if (!prop) return;
                  handleDislike(prop.id);
                  setCurrentMatchIndex(prev => Math.min(filteredProperties.length, prev + 1));
                }}>Rejeitar</Button>
                <Button className="flex-1" onClick={() => {
                  const prop = filteredProperties[currentMatchIndex];
                  if (!prop) return;
                  handleLike(prop.id);
                  setCurrentMatchIndex(prev => Math.min(filteredProperties.length, prev + 1));
                }}>Curtir</Button>
              </div>

              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => { setCurrentMatchIndex(0); }}>Recomeçar</Button>
                <Button variant="outline" onClick={() => setIsMatchModeOpen(false)}>Fechar</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Controls */}
      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Card className="mb-8 bg-white/60 backdrop-blur-sm">
          <CardHeader>
                        <CardTitle className="text-xl">Procura</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {Object.entries(selectedSites).map(([key, val]) => (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={(e) => setSelectedSites((prev) => ({ ...prev, [key]: e.target.checked }))}
                    />
                    <span className="capitalize">{key.replace(/([a-z])([A-Z])/g, '$1 $2')}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Cidade</Label>
                  <Input value={cidadeScraping} onChange={(e) => setCidadeScraping(e.target.value)} placeholder="Ex: Belo Horizonte" />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Bairro</Label>
                  <Input value={bairroScraping} onChange={(e) => setBairroScraping(e.target.value)} placeholder="Opcional: bairro" />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Tipo</Label>
                  <Select value={tipoImovel} onValueChange={setTipoImovel}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Selecione o tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="indiferente">Indiferente</SelectItem>
                      <SelectItem value="apartamentos">Apartamentos</SelectItem>
                      <SelectItem value="casas">Casas</SelectItem>
                      <SelectItem value="garagens">Garagem</SelectItem>
                      <SelectItem value="estacionamento">Estacionamento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Button
                  onClick={handleStartScrapingStream}
                  disabled={isScrapingActive}
                  className="gap-2 bg-green-600 hover:bg-green-700"
                >
                  <Play className="h-4 w-4" />
                  {isScrapingActive ? "Scraping Ativo..." : "Iniciar"}
                </Button>

                <Button
                  onClick={handleStopScraping}
                  disabled={!isScrapingActive}
                  variant="destructive"
                  className="gap-2"
                >
                  <Square className="h-4 w-4" />
                  Parar
                </Button>

                <div className="flex items-center gap-2 ml-auto">
                  <div className={`w-3 h-3 rounded-full ${isScrapingActive ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                  <span className="text-sm text-gray-600">
                    Status: {isScrapingActive ? "Coletando dados..." : "Pausado"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
                </Card>

                {/* Filters */}
        <Card className="mb-8 bg-white/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filtros e Ordenação
              </div>
              <Select value={`${sortOption.field}-${sortOption.direction}`} onValueChange={(value) => {
                const [field, direction] = value.split('-') as [SortOption['field'], SortOption['direction']];
                setSortOption({ field, direction });
              }}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="valor-desc">
                    <div className="flex items-center gap-2">
                      <ArrowUpDown className="h-4 w-4" />
                      Maior Valor
                    </div>
                  </SelectItem>
                  <SelectItem value="valor-asc">
                    <div className="flex items-center gap-2">
                      <ArrowUpDown className="h-4 w-4" />
                      Menor Valor
                    </div>
                  </SelectItem>
                  <SelectItem value="tamanho-desc">
                    <div className="flex items-center gap-2">
                      <ArrowUpDown className="h-4 w-4" />
                      Maior Tamanho
                    </div>
                  </SelectItem>
                  <SelectItem value="tamanho-asc">
                    <div className="flex items-center gap-2">
                      <ArrowUpDown className="h-4 w-4" />
                      Menor Tamanho
                    </div>
                  </SelectItem>
                  {userLocation && (
                    <>
                      <SelectItem value="distancia-asc">
                        <div className="flex items-center gap-2">
                          <ArrowUpDown className="h-4 w-4" />
                          Mais Próximo
                        </div>
                      </SelectItem>
                      <SelectItem value="distancia-desc">
                        <div className="flex items-center gap-2">
                          <ArrowUpDown className="h-4 w-4" />
                          Mais Distante
                        </div>
                      </SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 p-3 bg-blue-50 border border-blue-100 rounded flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={filters.m2Max >= INFINITE} onChange={(e) => setFilters(prev => ({ ...prev, m2Max: e.target.checked ? INFINITE : 10000 }))} />
                <span className="text-sm font-medium">Tamanho sem limite</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={filters.distanciaMax >= INFINITE} onChange={(e) => setFilters(prev => ({ ...prev, distanciaMax: e.target.checked ? INFINITE : 50 }))} />
                <span className="text-sm font-medium">Distância sem limite</span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Price Filter */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Valor (R$)</Label>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Valor mínimo"
                      value={filters.valorMin}
                      onChange={(e) => setFilters(prev => ({ ...prev, valorMin: e.target.value }))}
                      className="flex-1"
                    />
                    <Input
                      placeholder="Valor máximo"
                      value={filters.valorMax}
                      onChange={(e) => setFilters(prev => ({ ...prev, valorMax: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                  <div className="text-xs text-gray-600 text-center">
                    Digite valores como: 500000 ou 1500000
                  </div>
                </div>
              </div>

              {/* Size Filter */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Tamanho (m²)</Label>
                <div className="space-y-2">
                  <Slider
                    value={[filters.m2Min, filters.m2Max >= INFINITE ? 10000 : filters.m2Max]}
                    onValueChange={([min, max]) =>
                      setFilters(prev => ({ ...prev, m2Min: min, m2Max: max }))
                    }
                    max={10000}
                    min={0}
                    step={10}
                    className="w-full"
                  />
                  <div className="flex justify-between items-center text-xs text-gray-600">
                    <span>{filters.m2Min} m²</span>
                    <span>{filters.m2Max >= INFINITE ? 'Sem limite' : `${filters.m2Max} m²`}</span>
                  </div>
                </div>
              </div>

              {/* Distance Filter */}
              {userLocation && (
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Distância máxima (km)</Label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <Slider
                        value={[filters.distanciaMax >= INFINITE ? 100 : filters.distanciaMax]}
                        onValueChange={([max]) => setFilters(prev => ({ ...prev, distanciaMax: max }))}
                        max={100}
                        min={0}
                        step={1}
                        className="flex-1"
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>0 km</span>
                      <span>{filters.distanciaMax >= INFINITE ? 'Sem limite' : `${filters.distanciaMax} km`}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Rooms Filter (multi-select checkboxes) */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Quartos (selecione um ou mais)</Label>
                <div className="flex flex-wrap gap-2">
                  {['1','2','3','4','5+'].map(opt => (
                    <label key={opt} className="flex items-center gap-2">
                      <input type="checkbox" checked={filters.quartos.includes(opt) || filters.quartos.includes('all')} onChange={(e) => {
                        const checked = e.target.checked;
                        setFilters(prev => {
                          const prevArr = prev.quartos.includes('all') ? [] : [...prev.quartos];
                          if (checked) {
                            return { ...prev, quartos: Array.from(new Set([...prevArr, opt])) };
                          } else {
                            const filtered = prevArr.filter(x => x !== opt);
                            return { ...prev, quartos: filtered.length === 0 ? ['all'] : filtered };
                          }
                        });
                      }} />
                      <span className="text-sm">{opt} quartos</span>
                    </label>
                  ))}
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={filters.quartos.includes('all')} onChange={(e) => setFilters(prev => ({ ...prev, quartos: e.target.checked ? ['all'] : [] }))} />
                    <span className="text-sm">Todos</span>
                  </label>
                </div>
              </div>

              {/* Parking Filter (multi-select) */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Vagas de Garagem (selecione um ou mais)</Label>
                <div className="flex flex-wrap gap-2">
                  {['0','1','2','3','4+'].map(opt => (
                    <label key={opt} className="flex items-center gap-2">
                      <input type="checkbox" checked={filters.vagas.includes(opt) || filters.vagas.includes('all')} onChange={(e) => {
                        const checked = e.target.checked;
                        setFilters(prev => {
                          const prevArr = prev.vagas.includes('all') ? [] : [...prev.vagas];
                          if (checked) {
                            return { ...prev, vagas: Array.from(new Set([...prevArr, opt])) };
                          } else {
                            const filtered = prevArr.filter(x => x !== opt);
                            return { ...prev, vagas: filtered.length === 0 ? ['all'] : filtered };
                          }
                        });
                      }} />
                      <span className="text-sm">{opt}</span>
                    </label>
                  ))}
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={filters.vagas.includes('all')} onChange={(e) => setFilters(prev => ({ ...prev, vagas: e.target.checked ? ['all'] : [] }))} />
                    <span className="text-sm">Todas</span>
                  </label>
                </div>
              </div>

              {/* Bathrooms Filter (multi-select) */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Banheiros (selecione um ou mais)</Label>
                <div className="flex flex-wrap gap-2">
                  {['1','2','3','4+'].map(opt => (
                    <label key={opt} className="flex items-center gap-2">
                      <input type="checkbox" checked={filters.banhos.includes(opt)} onChange={(e) => {
                        const checked = e.target.checked;
                        setFilters(prev => {
                          const prevArr = [...prev.banhos];
                          if (checked) return { ...prev, banhos: Array.from(new Set([...prevArr, opt])) };
                          return { ...prev, banhos: prevArr.filter(x => x !== opt) };
                        });
                      }} />
                      <span className="text-sm">{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

                            <div className="space-y-3">
                <Label className="text-sm font-medium">Status</Label>
                <div className="flex gap-3 items-center">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={statusFilters.naPlanta} onChange={(e) => setStatusFilters(prev => ({ ...prev, naPlanta: e.target.checked }))} /> Na Planta</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={statusFilters.emConstrucao} onChange={(e) => setStatusFilters(prev => ({ ...prev, emConstrucao: e.target.checked }))} /> Em Construção</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={statusFilters.leilao} onChange={(e) => setStatusFilters(prev => ({ ...prev, leilao: e.target.checked }))} /> Leilão</label>
                </div>
              </div>

              {/* Clear Filters */}
              <div className="space-y-3 flex items-end">
                <Button
                  variant="outline"
                  onClick={() => { setFilters({
                  valorMin: "",
                  valorMax: "",
                  m2Min: 0,
                  m2Max: 10000,
                  quartos: ['all'],
                  vagas: ['all'],
                  banhos: [],
                  distanciaMax: 50
                }); setStatusFilters({ naPlanta: true, emConstrucao: true, leilao: true }); }}
                  className="w-full"
                >
                  Limpar Filtros
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Preferências de Ranqueamento */}
        <Card className="mb-6 bg-white/60 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 text-yellow-500" />
                Preferências de Ranqueamento
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Tamanho mínimo (m²)</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" value={prefTamanhoValue ?? ''} onChange={(e) => setPrefTamanhoValue(e.target.value === '' ? null : Number(e.target.value))} className="w-32" />
                  <Label className="text-sm">Prioridade</Label>
                  <select value={prefTamanhoPriority} onChange={(e) => setPrefTamanhoPriority(Number(e.target.value))} className="border rounded p-1">
                    {[1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Quartos mínimos</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" value={prefQuartosValue ?? ''} onChange={(e) => setPrefQuartosValue(e.target.value === '' ? null : Number(e.target.value))} className="w-32" />
                  <Label className="text-sm">Prioridade</Label>
                  <select value={prefQuartosPriority} onChange={(e) => setPrefQuartosPriority(Number(e.target.value))} className="border rounded p-1">
                    {[1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Banheiros mínimos</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" value={prefBanheirosValue ?? ''} onChange={(e) => setPrefBanheirosValue(e.target.value === '' ? null : Number(e.target.value))} className="w-32" />
                  <Label className="text-sm">Prioridade</Label>
                  <select value={prefBanheirosPriority} onChange={(e) => setPrefBanheirosPriority(Number(e.target.value))} className="border rounded p-1">
                    {[1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Distância máxima (km)</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" value={prefDistanciaValue ?? ''} onChange={(e) => setPrefDistanciaValue(e.target.value === '' ? null : Number(e.target.value))} className="w-32" />
                  <Label className="text-sm">Prioridade</Label>
                  <select value={prefDistanciaPriority} onChange={(e) => setPrefDistanciaPriority(Number(e.target.value))} className="border rounded p-1">
                    {[1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>

              <div className="md:col-span-2 flex items-center gap-3 mt-2">
                <Button onClick={calculateBestMatchFromIndex} className="bg-green-600 hover:bg-green-700 gap-2">
                  <Star className="h-4 w-4" />
                  Calcular melhor imóvel
                </Button>
                <Button variant="outline" onClick={() => { localStorage.removeItem(`propertyRankingOrder_${getCurrentUser()?.id ?? 'guest'}`); toast.info('Destaque removido'); }}>Remover destaque</Button>
                <div className="text-sm text-gray-600 ml-auto">A prioridade 1 recebe o maior peso.</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-white/60 backdrop-blur-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total de Imóveis</p>
                                    <p className="text-3xl font-bold text-blue-600">
                    {filteredProperties.length}
                    {filteredProperties.length !== properties.length &&
                      <span className="text-lg text-gray-500">/{properties.length}</span>
                    }
                  </p>
                </div>
                <Home className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/60 backdrop-blur-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Fonte</p>
                  <p className="text-xl font-bold text-purple-600">{
                    (() => {
                      const set = new Set<string>();
                      for (const p of properties) {
                        const s = p.site || (function() { try { return new URL(p.link).hostname.replace(/^www\./, ""); } catch { return ""; } })();
                        if (s) set.add(s);
                      }
                      if (set.size === 0) return "—";
                      if (set.size === 1) return Array.from(set)[0];
                      return "Múltiplas fontes";
                    })()
                  }</p>
                </div>
                <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold text-sm">Q</span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white/60 backdrop-blur-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Última Atualização</p>
                  <p className="text-lg font-bold text-green-600">
                    {properties.length > 0 ? "Agora há pouco" : "Nenhuma"}
                  </p>
                </div>
                <div className={`w-3 h-3 rounded-full ${properties.length > 0 ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Featured Best Match Card */}
        {likedProperties.length > 0 && (function() {
          const scored = likedProperties.map(p => {
            const enhanced = enhanceProperty(p);
            return { item: enhanced, score: computeScoreForProperty(enhanced) };
          }).sort((a, b) => b.score - a.score);

          const bestMatch = scored[0];
          if (bestMatch && bestMatch.score > 0) {
            const property = bestMatch.item;
            return (
              <Card key={property.id} className="overflow-hidden bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-300 mb-8 hover:shadow-xl transition-all duration-300">
                <div className="relative">
                  <img
                    src={property.imagem || "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop"}
                    alt={property.nome}
                    className="w-full h-64 object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop";
                    }}
                  />
                  <Badge className="absolute top-4 left-4 bg-yellow-500 text-yellow-900 text-sm font-bold">
                    ⭐ Melhor Imóvel
                  </Badge>
                  <Badge className="absolute top-4 right-4 bg-orange-600">
                    {(property.site || (function(){ try { return new URL(property.link).hostname.replace(/^www\./, ""); } catch { return "Fonte"; } })())}
                  </Badge>
                </div>
                <CardContent className="p-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">
                        {property.nome}
                      </h2>
                      <div className="flex items-center gap-2 mb-4">
                        <MapPin className="h-5 w-5 text-gray-500" />
                        <p className="text-lg text-gray-600">{property.localizacao}</p>
                      </div>
                      <p className="text-3xl font-bold text-green-600 mb-4">
                        {property.valor}
                      </p>
                      <div className="flex flex-wrap gap-2 mb-4">
                        <Badge variant="secondary" className="gap-1">
                          <Maximize2 className="h-4 w-4" />
                          {property.m2}
                        </Badge>
                        <Badge variant="secondary" className="gap-1">
                          <Home className="h-4 w-4" />
                          {property.quartos}
                        </Badge>
                        <Badge variant="secondary" className="gap-1">
                          <Car className="h-4 w-4" />
                          {property.garagem} vagas
                        </Badge>
                        {property.distancia && userLocation && (
                          <Badge variant="outline" className="gap-1 border-orange-200 text-orange-700">
                            <MapPin className="h-4 w-4" />
                            {property.distancia.toFixed(1)} km
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-6 border border-yellow-200">
                      <h3 className="font-semibold text-lg mb-4 text-yellow-900">Score de Compatibilidade</h3>
                      <div className="space-y-3">
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-sm font-medium text-gray-700">Compatibilidade Geral</span>
                            <span className="text-lg font-bold text-yellow-600">{(bestMatch.score * 100).toFixed(0)}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-3">
                            <div
                              className="bg-gradient-to-r from-yellow-400 to-orange-500 h-3 rounded-full transition-all duration-300"
                              style={{ width: `${bestMatch.score * 100}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <Button
                        onClick={() => window.open(property.link, '_blank')}
                        className="w-full mt-6 bg-yellow-600 hover:bg-yellow-700 gap-2"
                      >
                        <Star className="h-4 w-4" />
                        Ver este imóvel
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          }
          return null;
        })()}

                        {/* Properties Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProperties.map((property) => (
            <Card
              key={property.id}
              className={`overflow-hidden bg-white/80 backdrop-blur-sm hover:shadow-lg transition-all duration-300 hover:scale-[1.02] relative
                ${swipedCard === property.id ? 'transform scale-95 opacity-50' : ''}
              `}
              onTouchStart={(e) => { const el = (e.target as HTMLElement); if (el.closest && el.closest('button, a, input, textarea, select')) return; handleTouchStart(e, property.id); }}
              onTouchMove={(e) => { const el = (e.target as HTMLElement); if (el.closest && el.closest('button, a, input, textarea, select')) return; handleTouchMove(e, property.id); }}
              onTouchEnd={(e) => { const el = (e.target as HTMLElement); if (el.closest && el.closest('button, a, input, textarea, select')) return; handleTouchEnd(property.id); }}
              style={{ touchAction: 'pan-y' }}
            >
              <div className="relative">
                <img
                  src={property.imagem || "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop"}
                  alt={property.nome}
                  className="w-full h-48 object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400&h=300&fit=crop";
                  }}
                />
                <Badge className="absolute top-3 right-3 bg-blue-600">
                  {(property.site || (function(){ try { return new URL(property.link).hostname.replace(/^www\./, ""); } catch { return "Fonte"; } })())}
                </Badge>
              </div>

              <CardContent className="p-6">
                <h3 className="font-bold text-lg text-gray-900 mb-2 line-clamp-2">
                  {property.nome}
                </h3>
                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {(property.tags || []).map((t: string) => (
                    <span key={t} className="text-xs bg-gray-200 px-2 py-1 rounded-full">{t}</span>
                  ))}
                  <button className="text-xs text-blue-600 ml-2" onClick={() => { setSelectedPropertyForTag(property); setIsTagModalOpen(true); }}>Editar tags</button>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <MapPin className="h-4 w-4 text-gray-500" />
                  <p className="text-sm text-gray-600 line-clamp-1">{property.localizacao}</p>
                </div>
                
                <div className="text-2xl font-bold text-green-600 mb-4">
                  {property.valor}
                </div>
                
                                <div className="flex flex-wrap gap-2 mb-4">
                  <Badge variant="secondary" className="gap-1">
                    <Maximize2 className="h-3 w-3" />
                    {property.m2}
                  </Badge>
                  <Badge variant="secondary" className="gap-1">
                    <Home className="h-3 w-3" />
                    {property.quartos}
                  </Badge>
                  <Badge variant="secondary" className="gap-1">
                    <Car className="h-3 w-3" />
                    {property.garagem} vagas
                  </Badge>
                  {property.distancia && userLocation && (
                    <Badge variant="outline" className="gap-1 border-blue-200 text-blue-700">
                      <MapPin className="h-3 w-3" />
                      {property.distancia.toFixed(1)} km
                    </Badge>
                  )}
                </div>
                
                                <div className="space-y-2">
                  <div className="flex gap-2">
                                        <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDislike(property.id)}
                      className="flex-1 gap-2"
                    >
                      <ThumbsDown className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => window.open(property.link, '_blank')}
                      variant="outline"
                      className="flex-1"
                    >
                      Ver Detalhes
                    </Button>
                                        <Button
                      size="sm"
                      onClick={() => handleLike(property.id)}
                      className="flex-1 gap-2 bg-pink-600 hover:bg-pink-700"
                    >
                      <Heart className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="text-xs text-center text-gray-500">
                    ← Arraste para rejeitar | Arraste para curtir →
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

                {filteredProperties.length === 0 && properties.length === 0 && (
          <Card className="bg-white/60 backdrop-blur-sm">
            <CardContent className="p-12 text-center">
              <Home className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Nenhum imóvel encontrado
              </h3>
              <p className="text-gray-600 mb-6">
                Inicie o scraping para começar a coletar dados dos sites selecionados ou importe um arquivo Excel
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button onClick={handleStartScraping} className="gap-2">
                  <Play className="h-4 w-4" />
                  Iniciar Coleta
                </Button>
                <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-2">
                  <Upload className="h-4 w-4" />
                  Importar Excel
                </Button>
              </div>
            </CardContent>
          </Card>
                )}

        {filteredProperties.length === 0 && properties.length > 0 && (
          <Card className="bg-white/60 backdrop-blur-sm">
            <CardContent className="p-12 text-center">
              <Filter className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Nenhum imóvel encontrado com esses filtros
              </h3>
              <p className="text-gray-600 mb-6">
                Tente ajustar os filtros para ver mais resultados. Temos {properties.length} imóveis disponíveis.
              </p>
                            <Button
                variant="outline"
                onClick={() => setFilters({
                  valorMin: "",
                  valorMax: "",
                  m2Min: 0,
                  m2Max: 10000,
                  quartos: ['all'],
                  vagas: ['all'],
                  banhos: [],
                  distanciaMax: 50
                })}
              >
                Limpar Filtros
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Tag Editor Dialog */}
      <Dialog open={isTagModalOpen} onOpenChange={setIsTagModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Tags</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 p-2">
            <div>
              <Label>Tags atuais</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {selectedPropertyForTag && (selectedPropertyForTag.tags || []).map(t => (
                  <span key={t} className="flex items-center gap-2 bg-gray-100 px-2 py-1 rounded-full text-sm">
                    {t}
                    <button className="text-red-500 text-xs" onClick={() => {
                      if (!selectedPropertyForTag) return;
                      const updated = (selectedPropertyForTag.tags || []).filter(x => x !== t);
                      setSelectedPropertyForTag({ ...selectedPropertyForTag, tags: updated });
                      saveTagsForProperty(selectedPropertyForTag.id, updated);
                    }}>x</button>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="newTag">Adicionar nova tag</Label>
              <div className="flex gap-2 mt-2">
                <Input id="newTag" placeholder="Digite a tag" value={newTagInput} onChange={(e) => setNewTagInput(e.target.value)} />
                <Button onClick={() => {
                  if (!selectedPropertyForTag || !newTagInput.trim()) return;
                  const t = newTagInput.trim();
                  const existing = selectedPropertyForTag.tags || [];
                  if (!existing.includes(t)) {
                    const updated = [...existing, t];
                    setSelectedPropertyForTag({ ...selectedPropertyForTag, tags: updated });
                    saveTagsForProperty(selectedPropertyForTag.id, updated);
                  }
                  setNewTagInput('');
                }}>Adicionar</Button>
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <Button variant="outline" onClick={() => setIsTagModalOpen(false)}>Fechar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileUpload}
        className="hidden"
      />
    </div>
  );
}
