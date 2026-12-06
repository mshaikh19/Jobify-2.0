import React from 'react';

export default function RecruiterNote({ note }) {
  if (!note) return null;

  return (
    <p className="text-amber-700">
      <span className="font-bold">Internal note:</span> {note}
    </p>
  );
}