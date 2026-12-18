(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./schema.js'));
  } else {
    root.ScreenDemo = factory(root.ScreenSchema);
  }
})(globalThis, function (schema) {
  function createEventDesign() {
    const design = schema.createDesign('Campus Build Day');
    const node = (id, type, props, style, source, children) => ({
      id, type, props, style, source, ...(children ? { children } : {})
    });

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

  return { createEventDesign };
});
