import { useState, useEffect } from 'react';
import { AEDMap } from './aedmap';
import { AddAEDForm } from './aedform';
import { fetchAEDs } from './lib/api';
import { MapPin, Loader2, Plus } from 'lucide-react';
import SearchBar from './SearchBar';
import { idbGet, idbSet, OSM_CACHE_KEY } from './lib/osmdb';
import './aedmap.css';

function App() {
  const [aeds, setAeds] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [mapCenter, setMapCenter] = useState([48.8566, 2.3522]);
  const [userLocation, setUserLocation] = useState(null);
  const [osmNodes, setOsmNodes] = useState([]);
  const [isOsmLoading, setIsOsmLoading] = useState(true);
  const [osmProgress, setOsmProgress] = useState({ done: 0, total: 0 });
  const [osmError, setOsmError] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [mapZoom, setMapZoom] = useState(13);

  useEffect(() => {
    loadAEDs();
    getUserLocation();
    initOsmData();
  }, []);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = [
            position.coords.latitude,
            position.coords.longitude
          ];
          setUserLocation(location);
          setMapCenter(location);
        },
        (error) => {
          console.error('Geolocation error:', error);
        }
      );
    }
  };

  const loadAEDs = async () => {
    try {
      const data = await fetchAEDs();
      setAeds(data);
    } catch (error) {
      console.error('Error loading AEDs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const initOsmData = async () => {
    try {
      const cached = await idbGet(OSM_CACHE_KEY);
      if (cached && Array.isArray(cached) && cached.length > 0) {
        setOsmNodes(cached);
        setIsOsmLoading(false);
        return;
      }
      await fetchOsmWorldOnce();
    } catch (e) {
      setIsOsmLoading(false);
      setOsmError('OSM initialization failed');
    }
  };

  const fetchOsmWorldOnce = async () => {
    setIsOsmLoading(true);
    setOsmError(null);
    const OVERPASS_ENDPOINTS = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
      'https://overpass.openstreetmap.ru/api/interpreter'
    ];
    const tiles = [];
    for (let lat = -60; lat < 90; lat += 10) {
      for (let lon = -180; lon < 180; lon += 10) {
        const s = Math.max(-85, Math.min(85, lat));
        const n = Math.max(-85, Math.min(85, lat + 10));
        const w = Math.max(-180, Math.min(180, lon));
        const e = Math.max(-180, Math.min(180, lon + 10));
        tiles.push({ s, w, n, e });
      }
    }
    setOsmProgress({ done: 0, total: tiles.length });

    const byId = new Map();
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    let successTiles = 0;
    for (let i = 0; i < tiles.length; i++) {
      const bbox = tiles[i];
      const q = `[out:json][timeout:60];(node["emergency"="defibrillator"](${bbox.s},${bbox.w},${bbox.n},${bbox.e}););out body;`;
      try {
        let ok = false;
        let lastErr = null;
        for (const url of OVERPASS_ENDPOINTS) {
          try {
            const res = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
              body: `data=${encodeURIComponent(q)}`
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const nodes = (data.elements || []).filter(el => el.type === 'node');
            for (const n of nodes) byId.set(n.id, n);
            ok = true;
            successTiles += 1;
            break;
          } catch (err) {
            lastErr = err;
          }
        }
        if (!ok && lastErr) throw lastErr;
      } catch (e) {
        // ignore tile errors and continue
      }
      const nextDone = i + 1;
      setOsmProgress({ done: nextDone, total: tiles.length });
      if (nextDone % 3 === 0) await sleep(700);
    }

    const finalNodes = Array.from(byId.values());
    setOsmNodes(finalNodes);
    try { await idbSet(OSM_CACHE_KEY, finalNodes); } catch {}
    if (finalNodes.length === 0 || successTiles === 0) {
      setOsmError('OpenStreetMap data download failed. Please try again later.');
    }
    setIsOsmLoading(false);
  };

  const handleAEDAdded = () => {
    loadAEDs();
  };

  const handleSearch = async (address) => {
    try {
      setIsSearching(true);
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`
      );
      const data = await response.json();
      
      if (data && data[0]) {
        const { lat, lon } = data[0];
        setMapCenter([parseFloat(lat), parseFloat(lon)]);
        setMapZoom(18); // Mettre à jour le zoom à 18
      } else {
        alert('Aucun résultat trouvé pour cette adresse');
      }
    } catch (error) {
      console.error('Erreur lors de la recherche d\'adresse :', error);
      alert('Erreur lors de la recherche d\'adresse. Veuillez réessayer.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = () => {
    if (userLocation) {
      setMapCenter(userLocation);
    }
  };

  return (
    <div className="aedapp">
      <header className="aedapp-header">
        <div className="aedapp-header-inner">
          <div className="aedapp-header-title">
            <div className="aedapp-header-icon">
            </div>
            <h1 className="aedapp-title">AED MAP</h1>
          </div>
          <SearchBar 
            onSearch={handleSearch} 
            onClear={handleClearSearch}
            isLoading={isSearching}
          />
        </div>
      </header>

      <button
        onClick={() => setShowForm(true)}
        className="aedapp-fab"
      >
        <Plus size={20} />
        Add an AED
      </button>

      <main className="aedapp-main">
        <div className="aedapp-card">
          <div className="aedapp-card-bar">
            <div className="aedapp-count">
              <MapPin size={18} />
              <span>
                {aeds.length + osmNodes.length} defibrillator{(aeds.length + osmNodes.length) !== 1 ? 's' : ''} available
              </span>
            </div>
          </div>

          <div className="aedapp-mapwrap">
            {isOsmLoading && (
              <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.85)', display: 'grid', placeItems: 'center', zIndex: 10000 }}>
                <div style={{ textAlign: 'center', color: 'var(--text-dark)' }}>
                  <Loader2 className="aedapp-spinner" size={40} />
                  <p style={{ margin: '8px 0 4px' }}>Loading OpenStreetMap defibrillators…</p>
                  <p style={{ fontSize: 13, color: 'var(--text-light)' }}>{osmProgress.done} / {osmProgress.total} regions</p>
                  {osmError && (
                    <p style={{ marginTop: 8, fontSize: 13, color: '#b91c1c' }}>{osmError}</p>
                  )}
                </div>
              </div>
            )}
            {isLoading ? (
              <div className="aedapp-loading">
                <div className="aedapp-loading-inner">
                  <Loader2 className="aedapp-spinner" size={40} />
                  <p>Loading map...</p>
                </div>
              </div>
            ) : (
              <AEDMap 
                aeds={aeds} 
                center={mapCenter} 
                zoom={mapZoom}
                osmNodes={osmNodes}
              />
            )}
          </div>
        </div>
      </main>

      {showForm && (
        <AddAEDForm
          onAEDAdded={handleAEDAdded}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}

export default App;
