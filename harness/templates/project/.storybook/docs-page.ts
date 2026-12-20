import React from 'react';
import { Controls, Description, Primary, Stories, Title, useOf } from '@storybook/addon-docs/blocks';

type SketchbookDocs = {
  sketchbookAnatomy?: string;
  sketchbookContract?: string;
  sketchbookStatus?: string;
};

export function SketchbookDocsPage() {
  const meta = useOf('meta') as { preparedMeta?: { parameters?: { docs?: SketchbookDocs } } };
  const docs = meta.preparedMeta?.parameters?.docs ?? {};
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(Title),
    React.createElement(Description),
    React.createElement(
      'div',
      { className: 'sb-specimen-plate' },
      React.createElement('div', { className: 'sb-specimen-canvas' }, React.createElement(Primary)),
      React.createElement('div', { className: 'sb-specimen-controls' }, React.createElement(Controls)),
    ),
    React.createElement(Stories, { includePrimary: false }),
    docs.sketchbookAnatomy
      ? React.createElement(
          'section',
          { className: 'sb-docs-anatomy' },
          React.createElement('h2', null, 'Anatomy'),
          React.createElement('pre', null, docs.sketchbookAnatomy),
        )
      : null,
    docs.sketchbookContract
      ? React.createElement(
          'details',
          { className: 'sb-docs-contract' },
          React.createElement('summary', null, 'Contract'),
          React.createElement('pre', null, docs.sketchbookContract),
        )
      : null,
  );
}
