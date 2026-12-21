(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./schema.js'));
  } else {
    root.ScreenDemo = factory(root.ScreenSchema);
  }
})(globalThis, function (schema) {
  const node = (id, type, props, style, source, children) => ({
    id, type, props, style, source, ...(children ? { children } : {})
  });

  function createEventDesign() {
    const design = schema.createDesign('Campus Build Day');
    design.screen.components = [
      node('event-hero', 'section', {}, {
        backgroundColor: '#e9efe7', borderRadius: 22, padding: 36, gap: 14, alignment: 'left'
      }, 'Top section of the sketch', [
        node('event-title', 'heading', { text: 'Campus Build Day', level: 1 }, {
          color: '#15352c', fontSize: 54, fontWeight: 800
        }, 'Large title at the top of the sketch'),
        node('event-date', 'text', { text: '21 AUG · MAIN AUDITORIUM' }, {
          color: '#315a44', fontSize: 13, fontWeight: 700
        }, 'Date line below the sketch title'),
        node('event-description', 'text', { text: 'Bring an idea, find a team and build something together.' }, {
          color: '#39544a', fontSize: 17, width: '440px'
        }, 'Description lines in the centre'),
        node('event-register', 'button', { label: 'Register now', variant: 'primary' }, {
          color: '#ffffff', backgroundColor: '#1a4536', padding: 13, borderRadius: 9
        }, 'Outlined button below the description')
      ]),
      node('event-cards', 'section', {}, { direction: 'row', gap: 14 }, 'Two boxes at the bottom of the sketch', [
        node('event-workshops', 'card', {}, { padding: 20, gap: 8, borderRadius: 15, backgroundColor: '#f7f8f4' },
          'Left card in the sketch', [
            node('workshops-title', 'heading', { text: 'Workshops', level: 2 }, { fontSize: 21 }, 'Left card title'),
            node('workshops-copy', 'text', { text: 'Learn by doing in short, hands-on sessions.' }, {},
              'Left card description')
          ]),
        node('event-venue', 'card', {}, { padding: 20, gap: 8, borderRadius: 15, backgroundColor: '#f7f8f4' },
          'Right card in the sketch', [
            node('venue-title', 'heading', { text: 'Venue', level: 2 }, { fontSize: 21 }, 'Right card title'),
            node('venue-copy', 'text', { text: 'Main Auditorium. Doors open at 9 AM.' }, {}, 'Right card description')
          ])
      ])
    ];
    design.meta.generatedFrom = 'sample';
    return design;
  }

  function createWeatherCardDesign() {
    const design = schema.createDesign('Weather Status Card');
    design.screen.components = [
      node('wx-shell', 'card', {}, {
        backgroundColor: '#ff9500', borderColor: '#ff9500', borderRadius: 28, padding: 0, gap: 0
      }, 'Full mobile card container', [
        node('wx-body', 'section', {}, {
          padding: 28, gap: 20, alignment: 'left'
        }, 'Upper weather quote area', [
          node('wx-quote-icon', 'heading', { text: '“', level: 1 }, {
            color: '#ffffff', fontSize: 64, fontWeight: 800, lineHeight: 0.9
          }, 'Large opening quotation mark'),
          node('wx-headline', 'heading', { text: "It's overcast clouds with temp 38°C outside.", level: 1 }, {
            color: '#ffffff', fontSize: 32, fontWeight: 800, lineHeight: 1.15
          }, 'Main weather headline'),
          node('wx-dots', 'text', { text: '● ● ●' }, {
            color: '#ffffff', fontSize: 10, fontWeight: 700
          }, 'Three indicator dots'),
          node('wx-meter-row', 'section', {}, {
            direction: 'row', gap: 12, alignItems: 'center', justify: 'between', responsive: 'keep', width: '100%'
          }, 'Humidity bar and circle row', [
            node('wx-line', 'divider', {}, { backgroundColor: '#ffd28a', height: 1, flexGrow: 1 }, 'Progress line'),
            node('wx-badge', 'card', {}, {
              backgroundColor: '#ff9500', borderColor: '#ffd28a', borderWidth: 1, borderRadius: 99,
              paddingX: 14, paddingY: 12, width: '62px', alignItems: 'center', justify: 'center'
            }, 'Circular 91% badge', [
              node('wx-pct', 'text', { text: '91%' }, {
                color: '#ffffff', fontSize: 13, fontWeight: 700, textAlign: 'center'
              }, 'Humidity percentage')
            ])
          ]),
          node('wx-date-row', 'section', {}, {
            direction: 'row', gap: 8, alignItems: 'center', responsive: 'keep'
          }, 'Date row', [
            node('wx-day', 'text', { text: 'WEDNESDAY 15' }, { color: '#ffffff', fontSize: 12, fontWeight: 700 }, 'Day'),
            node('wx-year', 'text', { text: '· 2026' }, { color: '#ffe0a8', fontSize: 12, fontWeight: 600 }, 'Year')
          ]),
          node('wx-socials', 'section', {}, {
            direction: 'row', gap: 10, alignItems: 'center', responsive: 'keep'
          }, 'Social icon row', [
            node('wx-s1', 'icon', { name: 'share' }, { color: '#ffffff', fontSize: 16 }, 'Share icon'),
            node('wx-s2', 'icon', { name: 'message' }, { color: '#ffffff', fontSize: 16 }, 'Message icon'),
            node('wx-s3', 'icon', { name: 'globe' }, { color: '#ffffff', fontSize: 16 }, 'Globe icon')
          ]),
          node('wx-credit', 'section', {}, { alignment: 'right', gap: 2, paddingY: 12, width: '100%' }, 'Bottom right caption', [
            node('wx-song', 'text', { text: 'Chal Bombay' }, { color: '#ffffff', fontSize: 13, fontWeight: 700, textAlign: 'right' }, 'Track title'),
            node('wx-artist', 'text', { text: 'by DIVINE' }, { color: '#ffe4b5', fontSize: 11, textAlign: 'right' }, 'Artist')
          ])
        ]),
        node('wx-dock', 'section', {}, {
          backgroundColor: '#ffffff', borderRadius: 24, paddingX: 16, paddingY: 14,
          direction: 'row', gap: 8, alignItems: 'center', justify: 'between', responsive: 'keep', width: '100%'
        }, 'Bottom white action dock', [
          node('wx-time', 'button', { label: '01:55', variant: 'secondary' }, {
            backgroundColor: '#eef1f4', borderColor: '#eef1f4', color: '#1f2933', borderRadius: 12, paddingX: 16, paddingY: 8, fontSize: 14, fontWeight: 700
          }, 'Time pill'),
          node('wx-nav-1', 'button', { label: '', variant: 'ghost', icon: 'home' }, { color: '#334155', paddingX: 8, paddingY: 6 }, 'Home icon'),
          node('wx-nav-2', 'button', { label: '', variant: 'ghost', icon: 'message' }, { color: '#334155', paddingX: 8, paddingY: 6 }, 'Chat icon'),
          node('wx-nav-3', 'button', { label: '', variant: 'ghost', icon: 'image' }, { color: '#334155', paddingX: 8, paddingY: 6 }, 'Camera icon'),
          node('wx-play', 'button', { label: '▶', variant: 'primary' }, {
            backgroundColor: '#ff9500', borderColor: '#ff9500', color: '#ffffff', borderRadius: 99, paddingX: 13, paddingY: 8, fontSize: 14
          }, 'Circular play button')
        ])
      ])
    ];
    design.meta.generatedFrom = 'sample';
    return design;
  }

  function createDashboardDesign() {
    const design = schema.createDesign('SaaS Analytics');
    design.screen.components = [
      node('dash-top', 'section', {}, {
        direction: 'row', justify: 'between', alignItems: 'center', gap: 12, responsive: 'keep', width: '100%'
      }, 'Dashboard header bar', [
        node('dash-title-wrap', 'section', {}, { gap: 4 }, 'Header title group', [
          node('dash-title', 'heading', { text: 'Overview', level: 1 }, { fontSize: 28, fontWeight: 800, color: '#0f172a' }, 'Page title'),
          node('dash-sub', 'text', { text: 'Track revenue, active users and conversion velocity.' }, { fontSize: 13, color: '#64748b' }, 'Subtitle')
        ]),
        node('dash-cta', 'button', { label: 'Export report', variant: 'primary', icon: 'arrow' }, {
          backgroundColor: '#0f766e', borderColor: '#0f766e', color: '#ffffff', borderRadius: 10, paddingX: 14, paddingY: 10
        }, 'Primary report button')
      ]),
      node('dash-kpis', 'section', {}, {
        direction: 'grid', gridColumns: '1fr 1fr 1fr', gap: 14, width: '100%'
      }, 'Three KPI metric cards', [
        node('kpi-1', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: 14, padding: 20, gap: 6 }, 'Users KPI', [
          node('kpi-1-l', 'text', { text: 'Active Users' }, { fontSize: 12, fontWeight: 600, color: '#64748b' }, 'Label'),
          node('kpi-1-v', 'heading', { text: '24,810', level: 2 }, { fontSize: 30, fontWeight: 800, color: '#0f172a' }, 'Value'),
          node('kpi-1-d', 'text', { text: '+18.4% vs last month' }, { fontSize: 12, fontWeight: 600, color: '#0f766e' }, 'Delta')
        ]),
        node('kpi-2', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: 14, padding: 20, gap: 6 }, 'MRR KPI', [
          node('kpi-2-l', 'text', { text: 'Monthly Revenue' }, { fontSize: 12, fontWeight: 600, color: '#64748b' }, 'Label'),
          node('kpi-2-v', 'heading', { text: '$92,400', level: 2 }, { fontSize: 30, fontWeight: 800, color: '#0f172a' }, 'Value'),
          node('kpi-2-d', 'text', { text: '+11.2% vs last month' }, { fontSize: 12, fontWeight: 600, color: '#0f766e' }, 'Delta')
        ]),
        node('kpi-3', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: 14, padding: 20, gap: 6 }, 'Conversion KPI', [
          node('kpi-3-l', 'text', { text: 'Conversion Rate' }, { fontSize: 12, fontWeight: 600, color: '#64748b' }, 'Label'),
          node('kpi-3-v', 'heading', { text: '4.6%', level: 2 }, { fontSize: 30, fontWeight: 800, color: '#0f172a' }, 'Value'),
          node('kpi-3-d', 'text', { text: '+0.8% vs last month' }, { fontSize: 12, fontWeight: 600, color: '#0f766e' }, 'Delta')
        ])
      ]),
      node('dash-activity', 'card', {}, {
        backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: 14, padding: 20, gap: 12, width: '100%'
      }, 'Recent activity panel', [
        node('dash-act-h', 'heading', { text: 'Recent activity', level: 2 }, { fontSize: 16, fontWeight: 700, color: '#0f172a' }, 'Section title'),
        node('dash-div-1', 'divider', {}, { backgroundColor: '#e2e8f0' }, 'Divider'),
        node('dash-row-1', 'section', {}, { direction: 'row', justify: 'between', alignItems: 'center', responsive: 'keep', width: '100%' }, 'Row 1', [
          node('dash-r1-t', 'text', { text: 'Pro plan upgrade · acme-design.io' }, { fontSize: 13, color: '#1e293b' }, 'Activity text'),
          node('dash-r1-m', 'text', { text: '$199 · 4m ago' }, { fontSize: 12, fontWeight: 600, color: '#64748b' }, 'Meta')
        ]),
        node('dash-div-2', 'divider', {}, { backgroundColor: '#e2e8f0' }, 'Divider'),
        node('dash-row-2', 'section', {}, { direction: 'row', justify: 'between', alignItems: 'center', responsive: 'keep', width: '100%' }, 'Row 2', [
          node('dash-r2-t', 'text', { text: 'New workspace invited 6 teammates' }, { fontSize: 13, color: '#1e293b' }, 'Activity text'),
          node('dash-r2-m', 'text', { text: 'Team · 28m ago' }, { fontSize: 12, fontWeight: 600, color: '#64748b' }, 'Meta')
        ])
      ])
    ];
    design.meta.generatedFrom = 'sample';
    return design;
  }

  function createCreatorFeedDesign() {
    const design = schema.createDesign('Creator Feed');
    design.screen.components = [
      node('cf-nav', 'card', {}, {
        backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: 12, paddingX: 16, paddingY: 10,
        direction: 'row', justify: 'between', alignItems: 'center', gap: 12, responsive: 'keep', width: '100%'
      }, 'Top navigation bar', [
        node('cf-brand', 'heading', { text: 'Pulse', level: 2 }, { fontSize: 20, fontWeight: 800, color: '#1d4ed8' }, 'Brand mark'),
        node('cf-search', 'input', { placeholder: 'Search creators, posts…', kind: 'search' }, { width: '240px' }, 'Search input'),
        node('cf-nav-btns', 'section', {}, { direction: 'row', gap: 6, responsive: 'keep' }, 'Navigation icons', [
          node('cf-n1', 'button', { label: 'Home', variant: 'ghost', icon: 'home' }, { fontSize: 12 }, 'Home nav'),
          node('cf-n2', 'button', { label: 'Alerts', variant: 'ghost', icon: 'bell' }, { fontSize: 12 }, 'Notifications nav')
        ])
      ]),
      node('cf-grid', 'section', {}, {
        direction: 'grid', gridColumns: '1fr 2fr 1.1fr', gap: 14, width: '100%'
      }, 'Three-column desktop feed', [
        node('cf-left', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: 14, padding: 16, gap: 8 }, 'Profile sidebar', [
          node('cf-name', 'heading', { text: 'Maya Patel', level: 3 }, { fontSize: 17, fontWeight: 700, color: '#0f172a' }, 'Name'),
          node('cf-role', 'text', { text: 'Product Designer · Design Systems & Prototyping' }, { fontSize: 12, color: '#475569' }, 'Role bio'),
          node('cf-ldiv', 'divider', {}, { backgroundColor: '#e5e7eb' }, 'Divider'),
          node('cf-stat-1', 'text', { text: 'Profile views · 142' }, { fontSize: 12, fontWeight: 600, color: '#1d4ed8' }, 'Views stat'),
          node('cf-stat-2', 'text', { text: 'Post reach · 3,840' }, { fontSize: 12, fontWeight: 600, color: '#1d4ed8' }, 'Reach stat')
        ]),
        node('cf-center', 'section', {}, { gap: 12 }, 'Main feed column', [
          node('cf-composer', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: 14, padding: 14, gap: 10 }, 'Post composer', [
            node('cf-comp-in', 'input', { placeholder: 'Share an update or prototype…', kind: 'text' }, { width: '100%' }, 'Composer input'),
            node('cf-comp-row', 'section', {}, { direction: 'row', gap: 8, justify: 'between', responsive: 'keep', width: '100%' }, 'Composer actions', [
              node('cf-act-img', 'button', { label: 'Media', variant: 'ghost', icon: 'image' }, { fontSize: 12 }, 'Media action'),
              node('cf-act-post', 'button', { label: 'Post', variant: 'primary' }, { backgroundColor: '#1d4ed8', borderColor: '#1d4ed8', color: '#ffffff', borderRadius: 8, paddingX: 16, paddingY: 8 }, 'Post button')
            ])
          ]),
          node('cf-post', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: 14, padding: 16, gap: 10 }, 'Feed post card', [
            node('cf-author', 'heading', { text: 'Arjun Nair', level: 3 }, { fontSize: 15, fontWeight: 700 }, 'Post author'),
            node('cf-copy', 'text', { text: 'Shipped a faster responsive card layout today. Container queries make mobile stacking effortless.' }, { fontSize: 13, color: '#334155' }, 'Post body'),
            node('cf-pdiv', 'divider', {}, { backgroundColor: '#e5e7eb' }, 'Divider'),
            node('cf-react', 'section', {}, { direction: 'row', gap: 12, responsive: 'keep' }, 'Reaction row', [
              node('cf-like', 'button', { label: 'Like · 48', variant: 'ghost', icon: 'heart' }, { fontSize: 12 }, 'Like button'),
              node('cf-comment', 'button', { label: 'Comment · 7', variant: 'ghost', icon: 'message' }, { fontSize: 12 }, 'Comment button')
            ])
          ])
        ]),
        node('cf-right', 'card', {}, { backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: 14, padding: 16, gap: 10 }, 'Trending sidebar', [
          node('cf-news-h', 'heading', { text: 'Trending', level: 3 }, { fontSize: 15, fontWeight: 700 }, 'Sidebar title'),
          node('cf-n-1', 'text', { text: 'AI UI tools in 2026 · 4.2k readers' }, { fontSize: 12, color: '#334155' }, 'Topic 1'),
          node('cf-n-2', 'text', { text: 'CSS container queries · 2.9k readers' }, { fontSize: 12, color: '#334155' }, 'Topic 2'),
          node('cf-n-3', 'text', { text: 'Local-first design files · 1.8k readers' }, { fontSize: 12, color: '#334155' }, 'Topic 3')
        ])
      ])
    ];
    design.meta.generatedFrom = 'sample';
    return design;
  }

  const SAMPLES = [
    { id: 'campus-build-day', name: 'Campus Build Day', tag: 'Event · Sketch', accent: '#1b4738', sketch: './campus-build-day-sketch.png', create: createEventDesign },
    { id: 'weather-status', name: 'Weather Status Card', tag: 'Mobile · UI Card', accent: '#ff9500', sketch: null, create: createWeatherCardDesign },
    { id: 'saas-dashboard', name: 'SaaS Analytics', tag: 'Desktop · Dashboard', accent: '#0f766e', sketch: null, create: createDashboardDesign },
    { id: 'creator-feed', name: 'Creator Feed', tag: 'Desktop · 3-Column', accent: '#1d4ed8', sketch: null, create: createCreatorFeedDesign }
  ];

  function createSampleDesign(id) {
    const sample = SAMPLES.find(item => item.id === id) || SAMPLES[0];
    return sample.create();
  }

  return {
    SAMPLES,
    createEventDesign,
    createWeatherCardDesign,
    createDashboardDesign,
    createCreatorFeedDesign,
    createSampleDesign
  };
});
