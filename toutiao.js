(function () {
  function isAd(row) {
    if (!row || typeof row !== 'object') return false;
    let card = row.content === undefined ? row : row.content;
    if (typeof card === 'string') {
      try { card = JSON.parse(card); } catch (_) { return false; }
    }
    if (!card || typeof card !== 'object') return false;
    const id = card.ad_id;
    const valid = typeof id === 'number' ? Number.isInteger(id) && id > 0 :
      typeof id === 'string' && /^[1-9]\d*$/.test(id);
    return valid && (card.is_ad === true || card.is_ad === 1 ||
      card.label === '广告' || card.tag === 'ad');
  }

  // Keep original JSON slices so 64-bit article IDs and cursors survive unchanged.
  function filter(url, body) {
    const route = /^https:\/\/(?:it\.snssdk\.com|api(?:3|5)?\.toutiaoapi\.com)\/api\/(news\/feed\/v\d+|ad\/(?:splash|popup)(?:\/v\d+)?)\/?(?:\?|$)/.exec(url);
    if (!route || typeof body !== 'string' || body.length > 4000000) return;
    const feed = route[1].startsWith('news/');
    if (feed && /[?&]category=(?!(&|$|__all__(?:&|$)))/.test(url)) return;
    const root = JSON.parse(body);
    if (!root || !Array.isArray(root.data)) return;
    const remove = root.data.map(isAd);
    if (!remove.some(Boolean) || (feed && remove.every(Boolean))) return;
    const tokens = /"(?:[^"\\]|\\.)*"|[{}\[\],:]/g;
    let depth = 0, start, pos, end, match;
    const slices = [];
    while ((match = tokens.exec(body))) {
      const t = match[0];
      if (depth === 1 && t[0] === '"' && JSON.parse(t) === 'data' &&
          /^\s*:/.test(body.slice(tokens.lastIndex))) {
        if (start !== undefined || !/^\s*:\s*\[/.test(body.slice(tokens.lastIndex))) return;
        start = pos = body.indexOf('[', tokens.lastIndex) + 1;
      }
      if (start !== undefined && end === undefined && depth === 2 && (t === ',' || t === ']')) {
        slices.push(body.slice(pos, match.index));
        pos = tokens.lastIndex;
        if (t === ']') end = match.index;
      }
      if (t === '[' || t === '{') depth++;
      if (t === ']' || t === '}') depth--;
    }
    if (end === undefined || slices.length !== remove.length) return;
    return body.slice(0, start) + slices.filter((_, i) => !remove[i]).join(',') + body.slice(end);
  }
  let result = {};
  try {
    const body = filter($request.url, $response.body);
    if (body !== undefined) result = {body};
  } catch (_) {}
  $done(result);
})();
