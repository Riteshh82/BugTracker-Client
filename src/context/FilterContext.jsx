import { createContext, useContext, useReducer, useCallback } from 'react';

const FilterContext = createContext(null);

export const initialFilters = {
  project: '',
  module: '',
  feature: '',
  priority: [],    // multi-select array
  status: [],      // multi-select array
  type: [],        // multi-select array
  severity: [],    // multi-select array
  environment: [], // multi-select array
  tags: [],        // multi-select array
  assignedTo: '',  // user id or ''
  due: '',         // '' | 'overdue' | 'soon' | 'none' (applied client-side)
  search: '',
  sortBy: 'createdAt',
  sortDir: 'desc',
};

function filterReducer(state, action) {
  switch (action.type) {
    case 'SET':
      return { ...state, [action.field]: action.value };
    case 'RESET':
      return { ...initialFilters, project: state.project };
    case 'SET_MANY':
      return { ...state, ...action.payload };
    default:
      return state;
  }
}

const ARRAY_FIELDS = ['priority', 'status', 'type', 'severity', 'environment', 'tags'];
const SCALAR_FIELDS = ['module', 'feature', 'assignedTo', 'due', 'search', 'sortBy', 'sortDir'];

/** Parse bug-table filters from URL search params (shareable views). */
export function filtersFromSearchParams(params) {
  const out = {};
  ARRAY_FIELDS.forEach((field) => {
    const raw = params.get(field);
    if (raw) out[field] = raw.split(',').filter(Boolean);
  });
  SCALAR_FIELDS.forEach((field) => {
    const raw = params.get(field);
    if (raw) out[field] = raw;
  });
  return out;
}

/** Serialize active filters back to URL search params (defaults omitted). */
export function filtersToSearchParams(filters) {
  const params = new URLSearchParams();
  ARRAY_FIELDS.forEach((field) => {
    if (filters[field]?.length) params.set(field, filters[field].join(','));
  });
  SCALAR_FIELDS.forEach((field) => {
    const value = filters[field];
    if (value && value !== initialFilters[field]) params.set(field, value);
  });
  return params;
}

export function FilterProvider({ children }) {
  const [filters, dispatch] = useReducer(filterReducer, initialFilters);

  const setFilter = useCallback((field, value) => {
    dispatch({ type: 'SET', field, value });
  }, []);

  const resetFilters = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  const setMany = useCallback((payload) => {
    dispatch({ type: 'SET_MANY', payload });
  }, []);

  const hasActiveFilters = Boolean(
    filters.module ||
      filters.feature ||
      filters.priority.length > 0 ||
      filters.status.length > 0 ||
      filters.type.length > 0 ||
      filters.severity.length > 0 ||
      filters.environment.length > 0 ||
      filters.tags.length > 0 ||
      filters.assignedTo ||
      filters.due ||
      filters.search
  );

  // Convert filters to API query params. `due` is intentionally excluded:
  // it is a relative window the client applies after fetching.
  const toQueryParams = (overrides = {}) => {
    const merged = { ...filters, ...overrides };
    const params = {};
    if (merged.project) params.project = merged.project;
    if (merged.module) params.module = merged.module;
    if (merged.feature) params.feature = merged.feature;
    ARRAY_FIELDS.forEach((field) => {
      if (merged[field]?.length) params[field] = merged[field].join(',');
    });
    if (merged.assignedTo) params.assignedTo = merged.assignedTo;
    if (merged.search) params.search = merged.search;
    params.sortBy = merged.sortBy;
    params.sortDir = merged.sortDir;
    return params;
  };

  return (
    <FilterContext.Provider
      value={{ filters, setFilter, resetFilters, setMany, hasActiveFilters, toQueryParams }}
    >
      {children}
    </FilterContext.Provider>
  );
}

export function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error('useFilters must be used within FilterProvider');
  return ctx;
}
