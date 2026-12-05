import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { View, Text } from 'react-native-web';
const html = renderToStaticMarkup(React.createElement(View, { style: { padding: 8 } }, React.createElement(Text, null, 'hello')));
console.log(html);
