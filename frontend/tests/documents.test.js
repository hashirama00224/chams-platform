import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  echapperHtml,
  urlLogoAbsolue,
  imprimerDocument,
} from '../src/utils/documents.js';

describe('S0.10 — échappement HTML', () => {
  it('échappe les balises et attributs', () => {
    expect(echapperHtml(`<script>alert('x')</script>`)).toBe(
      '&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;',
    );
    expect(echapperHtml(`"><img src=x onerror=alert(1)>`)).not.toContain('<img');
    expect(echapperHtml(null)).toBe('');
  });
});

describe('S0.10 — gabarits window.open', () => {
  let write;
  let close;
  let focus;
  let print;
  let openMock;

  beforeEach(() => {
    write = vi.fn();
    close = vi.fn();
    focus = vi.fn();
    print = vi.fn();
    openMock = vi.fn(() => ({
      document: { write, close },
      focus,
      print,
      opener: {},
    }));
    vi.stubGlobal('open', openMock);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('échappe le titre inséré dans le document imprimé', () => {
    imprimerDocument('<p>Contenu</p>', `<script>alert('titre')</script>`);

    expect(write).toHaveBeenCalledTimes(1);
    const html = write.mock.calls[0][0];
    expect(html).toContain('&lt;script&gt;alert(&#39;titre&#39;)&lt;/script&gt;');
    expect(html).not.toContain(`<script>alert('titre')</script>`);
    // Aucun script inline (compatibilité CSP script-src 'self')
    expect(html).not.toMatch(/<script[\s>]/i);
  });

  it('refuse un logo javascript: ou data: non-image', () => {
    expect(urlLogoAbsolue('javascript:alert(1)')).not.toContain('javascript:');
    expect(urlLogoAbsolue('data:text/html,<script>alert(1)</script>')).not.toContain('data:text/html');
    expect(urlLogoAbsolue('/logo.png')).toContain('/logo.png');
    expect(urlLogoAbsolue('https://cdn.example.com/logo.png')).toBe('https://cdn.example.com/logo.png');
  });

  it('ne déclenche pas l’impression si les pop-ups sont bloquées', () => {
    openMock.mockReturnValueOnce(null);
    imprimerDocument('<p>x</p>', 'Titre');
    expect(write).not.toHaveBeenCalled();
  });
});
