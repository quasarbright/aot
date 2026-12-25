// Saves from when the game was called something else: scores, keys and settings move to their new names, once.
try { for (const k of Object.keys(localStorage)) if (k.startsWith('aot.')) { const to = 'jotunheim.' + k.slice(4); if (localStorage.getItem(to) === null) localStorage.setItem(to, localStorage.getItem(k)); localStorage.removeItem(k); } } catch { /* private mode */ }
