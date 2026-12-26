import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { getFooterData, getServices, getSocials, getVentures, getWorks } from '@utils/content';
import { siteOrigin } from '@utils/jsonld';

const plainText = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** /llms.txt: factual Markdown summary for AI search, built from Content Collections. */
export const GET: APIRoute = async ({ site }) => {
  const origin = siteOrigin(site);
  const [works, services, about, footer, socials, ventures] = await Promise.all([
    getWorks(),
    getServices(),
    getEntry('about', 'about'),
    getFooterData(),
    getSocials(),
    getVentures(),
  ]);

  const lines = [
    '# Mercedes Astorima',
    '',
    '> Portafolio oficial de Mercedes Astorima, maquillaje profesional (novias, social, editorial) y estilismo en Lima, Perú.',
    '',
    '## Sobre mí',
    '',
    ...(about?.data.sections ?? []).flatMap((section) => [plainText(section.description), '']),
    `Más información: ${origin}/about`,
    '',
    '## Servicios',
    '',
    ...services.flatMap((service) => [
      `### ${service.data.title}`,
      '',
      service.data.description,
      '',
      `- Precio: ${service.data.price}`,
      ...service.data.features.map((feature) => `- Incluye: ${feature}`),
      `- Solicitar: ${origin}/contact?service=${service.id}`,
      '',
    ]),
    '## Trabajos',
    '',
    ...works.map(
      (work) =>
        `- [${work.data.title}](${origin}/work/${work.id}) (${work.data.category}, ${work.data.date}): ${work.data.description}`,
    ),
    '',
    '## Contacto',
    '',
    ...(footer ? [`- Ubicación: ${footer.address}`, `- Correo: ${footer.email}`, `- Teléfono y WhatsApp: ${footer.phone}`] : []),
    `- Formulario: ${origin}/contact`,
    ...socials.map((social) => `- ${social.name}: ${social.url}`),
    '',
    '## Marcas relacionadas',
    '',
    ...ventures.map((venture) => `- [${venture.name}](${venture.url}): ${venture.description}`),
    '',
  ];

  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
