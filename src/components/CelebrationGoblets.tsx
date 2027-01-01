import React from 'react';
import { CELEBRATION_GOBLETS_SVG } from '../utils/celebrationGoblets';

interface CelebrationGobletsProps {
  className?: string;
}

export const CelebrationGoblets: React.FC<CelebrationGobletsProps> = ({
  className = '',
}) => (
  <span
    className={`block ${className}`}
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: CELEBRATION_GOBLETS_SVG }}
  />
);
