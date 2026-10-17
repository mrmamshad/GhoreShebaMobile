export interface ApiMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ApiListResponse<T> {
  data: T[];
  meta: ApiMeta;
}

export interface ApiSingleResponse<T> {
  data: T;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
}

export type LoadState = 'idle' | 'loading' | 'refreshing' | 'paginating';
export type ViewState = 'idle' | 'loading' | 'success' | 'error' | 'empty';

export interface ScreenState<T> {
  viewState: ViewState;
  data: T;
  error: string | null;
  loadState: LoadState;
}
