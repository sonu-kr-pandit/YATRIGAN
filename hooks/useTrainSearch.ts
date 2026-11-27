'use client';

import { useQuery } from '@tanstack/react-query';
import { searchLocalTrains } from '@/lib/trains-db';
import { SearchResult } from '@/types/train';
import { ApiResponse } from '@/types/api';

async function fetchTrainSearch(query: string): Promise<SearchResult[]> {
  const res = await fetch(`/api/search?query=${encodeURIComponent(query)}`);
  if (!res.ok) {
    throw new Error('Failed to search trains');
  }
  const json: ApiResponse<SearchResult[]> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to search trains');
  }
  return json.data;
}

export function useTrainSearch(query: string) {
  const cleanQuery = query.trim();

  // Instant static results for instant typing feedback
  const fallbackData = searchLocalTrains(cleanQuery).map((t) => ({
    id: t.number,
    number: t.number,
    name: t.name,
    origin: { code: t.fromCode, name: t.from },
    destination: { code: t.toCode, name: t.to },
  }));

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['trainSearch', cleanQuery],
    queryFn: () => fetchTrainSearch(cleanQuery),
    staleTime: 60 * 1000,
    placeholderData: fallbackData.length > 0 ? fallbackData : undefined,
  });

  return {
    data: data || fallbackData,
    isLoading,
    isError,
    error,
  };
}
