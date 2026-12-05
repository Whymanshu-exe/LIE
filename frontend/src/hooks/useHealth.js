import { useEffect, useState } from 'react';
import api from '../lib/api';

export default function useHealth() {
  const [health, setHealth] = useState({
    loading: true,
    status: null,
    error: null
  });

  useEffect(() => {
    const controller = new AbortController();

    api.get('/health', { signal: controller.signal })
      .then(({ data }) => {
        setHealth({ loading: false, status: data.data.status, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setHealth({ loading: false, status: null, error: error.message });
      });

    return () => controller.abort();
  }, []);

  return health;
}
