import { useEffect, useState } from 'react';
import { loadCmsData, type CmsData } from '../data/cms';

export function useCmsData(): CmsData {
  const [cms, setCms] = useState<CmsData>(() => loadCmsData());

  useEffect(() => {
    const sync = () => setCms(loadCmsData());
    window.addEventListener('tixfly-cms-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('tixfly-cms-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return cms;
}
