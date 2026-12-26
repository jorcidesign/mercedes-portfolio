import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

export type WorkEntry = CollectionEntry<'works'>;
export type ServiceEntry = CollectionEntry<'services'>;

export async function getWorks(): Promise<WorkEntry[]> {
  const works = await getCollection('works');
  return works.sort((a, b) => Number(a.data.id) - Number(b.data.id));
}

export async function getFeaturedWorks(): Promise<WorkEntry[]> {
  const works = await getWorks();
  return works.filter((work) => work.data.featured);
}

export async function getServices(): Promise<ServiceEntry[]> {
  const services = await getCollection('services');
  return services.sort((a, b) => a.data.order - b.data.order);
}

export interface FooterData {
  visionText: string;
  address: string;
  email: string;
  phone: string;
}

export interface SocialItem {
  id: number;
  name: string;
  url: string;
  order: number;
}

export async function getHeroImages(): Promise<string[]> {
  const entry = await getEntry('site', 'hero');
  return entry && 'images' in entry.data ? entry.data.images : [];
}

export async function getFooterData(): Promise<FooterData | null> {
  const entry = await getEntry('site', 'footer');
  return entry && 'visionText' in entry.data ? entry.data : null;
}

export async function getSocials(): Promise<SocialItem[]> {
  const entry = await getEntry('site', 'social');
  const items = entry && 'items' in entry.data ? entry.data.items : [];
  return [...items].sort((a, b) => a.order - b.order);
}

export interface Venture {
  id: string;
  name: string;
  tagline: string;
  description: string;
  url: string;
  image?: string | undefined;
  imageAlt?: string | undefined;
  order: number;
}

export async function getVentures(): Promise<Venture[]> {
  const entry = await getEntry('site', 'ventures');
  const ventures = entry && 'ventures' in entry.data ? entry.data.ventures : [];
  return [...ventures].sort((a, b) => a.order - b.order);
}

export function formatWorkDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('es-PE', { year: 'numeric', month: 'long', timeZone: 'UTC' });
}
