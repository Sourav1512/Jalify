import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { JALIFY_BRANDING } from '@shared/branding.js';
import { DEFAULT_INTERNSHIP_TERMS } from '@shared/constants.js';

const PublicConfigContext = createContext(null);

export function PublicConfigProvider({ children }) {
  const [config, setConfig] = useState({
    branding: JALIFY_BRANDING,
    terms: DEFAULT_INTERNSHIP_TERMS,
    activeDrive: null,
  });
  const [internships, setInternships] = useState([]);
  const [loading, setLoading] = useState(true);

  const reloadPublicData = useCallback(async () => {
    try {
      const [cfgRes, intRes] = await Promise.all([
        api.get('/public/config'),
        api.get('/internships'),
      ]);
      if (cfgRes.data?.data) {
        setConfig({
          branding: cfgRes.data.data.branding || JALIFY_BRANDING,
          terms: cfgRes.data.data.terms || DEFAULT_INTERNSHIP_TERMS,
          activeDrive: cfgRes.data.data.activeDrive || null,
        });
      }
      if (intRes.data?.data?.internships) {
        setInternships(intRes.data.data.internships);
      }
    } catch {
      // Keep default branding fallback if API is unreachable during offline render
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadPublicData();
  }, [reloadPublicData]);

  return (
    <PublicConfigContext.Provider value={{ ...config, internships, loading, reloadPublicData }}>
      {children}
    </PublicConfigContext.Provider>
  );
}

export function usePublicConfig() {
  const ctx = useContext(PublicConfigContext);
  if (!ctx) throw new Error('usePublicConfig must be used inside PublicConfigProvider');
  return ctx;
}
