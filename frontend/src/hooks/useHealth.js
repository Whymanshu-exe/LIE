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
        const status = data?.data?.status;
        if (!status) {
          throw new Error('Backend returned an unexpected health response. Check the API URL and proxy configuration.');
        }
        setHealth({ loading: false, status, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const message = error.response?.data?.message || error.message;
        setHealth({ loading: false, status: null, error: message });
      });

    return () => controller.abort();
  }, []);

  return health;
}
