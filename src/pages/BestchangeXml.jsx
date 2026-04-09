import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

export default function BestchangeXml() {
  const [xml, setXml] = useState(null);

  useEffect(() => {
    // Set content-type hint in title (cosmetic only)
    document.title = 'bestchange.xml';

    base44.functions.invoke('bestchange', {})
      .then(res => {
        // res.data is the raw XML string returned by the function
        setXml(typeof res.data === 'string' ? res.data : JSON.stringify(res.data));
      })
      .catch(() => {
        setXml('<?xml version="1.0" encoding="UTF-8"?><rates></rates>');
      });
  }, []);

  // Render nothing until loaded
  if (xml === null) return null;

  // Replace the entire document with raw XML
  return (
    <pre
      style={{
        margin: 0,
        padding: 0,
        fontFamily: 'monospace',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
        background: 'white',
        color: 'black',
      }}
    >
      {xml}
    </pre>
  );
}