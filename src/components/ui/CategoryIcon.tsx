import React, { useState } from 'react';
import {
  Apple,
  Milk,
  Beef,
  Croissant,
  Snowflake,
  Package,
  CupSoda,
  Pill,
  Sparkles,
  Home,
  Box,
} from 'lucide-react';
import { ItemCategory } from '../../types';

const CATEGORY_ICON_MAP: Record<ItemCategory, React.ComponentType<{ className?: string }>> = {
  'Fruits & Vegetables': Apple,
  Dairy: Milk,
  'Meat & Seafood': Beef,
  Bakery: Croissant,
  'Frozen Food': Snowflake,
  Pantry: Package,
  Beverages: CupSoda,
  Medicine: Pill,
  'Personal Care': Sparkles,
  Household: Home,
  Other: Box,
};

const CATEGORY_TINT_MAP: Record<ItemCategory, string> = {
  'Fruits & Vegetables': 'bg-[#EDF6F1] text-[#2E7D5B]',
  Dairy: 'bg-[#F0F4F8] text-[#3B6287]',
  'Meat & Seafood': 'bg-[#FBF1F0] text-[#A8463E]',
  Bakery: 'bg-[#FBF5EB] text-[#9A6728]',
  'Frozen Food': 'bg-[#EEF6F9] text-[#2B6E8C]',
  Pantry: 'bg-[#F4F3EE] text-[#6B6148]',
  Beverages: 'bg-[#EFF5F4] text-[#2F6F69]',
  Medicine: 'bg-[#F9F0F4] text-[#943B64]',
  'Personal Care': 'bg-[#F3F1F8] text-[#5C4E8A]',
  Household: 'bg-[#F1F4F2] text-[#4C5C53]',
  Other: 'bg-[#F2F4F3] text-[#5C6861]',
};

interface CategoryIconProps {
  category: ItemCategory;
  size?: 'sm' | 'md' | 'lg';
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ category, size = 'md' }) => {
  const Icon = CATEGORY_ICON_MAP[category] ?? Box;
  const tint = CATEGORY_TINT_MAP[category] ?? CATEGORY_TINT_MAP.Other;

  const boxClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-10 h-10 rounded-xl';
  const iconClass =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  return (
    <div
      className={`${boxClass} ${tint} inline-flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <Icon className={iconClass} />
    </div>
  );
};

interface ItemThumbnailProps {
  imageUrl?: string;
  name: string;
  category: ItemCategory;
  size?: 'sm' | 'md' | 'lg';
}

export const ItemThumbnail: React.FC<ItemThumbnailProps> = ({
  imageUrl,
  name,
  category,
  size = 'md',
}) => {
  const [hasError, setHasError] = useState(false);

  const boxClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
        ? 'w-16 h-16 rounded-xl'
        : 'w-11 h-11 rounded-xl';

  if (imageUrl && !hasError) {
    return (
      <div className={`${boxClass} overflow-hidden shrink-0 border border-[#E3E8E5] bg-[#F2F5F3]`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return <CategoryIcon category={category} size={size} />;
};
