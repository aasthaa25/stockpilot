import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../lib/api';
import { onStockChanged } from '../lib/events';

/**
 * Declarative GET with loading / error / refetch.
 *   const { data, meta, loading, error, refetch } = useApi('/products', { page: 1 });
 * Options: skip (don't fetch), refreshOnStockChange (refetch after any stock operation).
 */
export function useApi(url, params = {}, { skip = false, refreshOnStockChange = false } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: !skip, error: null });
  const [version, setVersion] = useState(0);
  const paramsKey = JSON.stringify(params);
  const hasLoaded = useRef(false);

  const refetch = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (skip || !url) {
      setState((s) => ({ ...s, loading: false }));
      return undefined;
    }
    const controller = new AbortController();
    // Keep previous data while refreshing to avoid layout flashes.
    setState((s) => ({ ...s, loading: true, error: null }));

    const cleanParams = Object.fromEntries(
      Object.entries(JSON.parse(paramsKey)).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );

    api
      .get(url, { params: cleanParams, signal: controller.signal })
      .then((res) => {
        hasLoaded.current = true;
        const { data, pagination, meta } = res.data;
        setState({ data, meta: pagination || meta || null, loading: false, error: null });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
      });

    return () => controller.abort();
  }, [url, paramsKey, skip, version]);

  useEffect(() => (refreshOnStockChange ? onStockChanged(refetch) : undefined), [refreshOnStockChange, refetch]);

  return { ...state, refetch, initialLoading: state.loading && !hasLoaded.current };
}

export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
