// tuf-search: #CreatorProfileContext #creatorProfileContext
import React, { createContext, useState, useEffect, useContext } from 'react';
import {
  CREATOR_PROFILE_FIELDS,
  CREATOR_PROFILE_SETTINGS_KEY,
  readEntitySettings,
  writeEntitySettings,
} from '@/utils/storage/entitySettings';

const DEFAULT_SETTINGS = {
  searchQuery: '',
  sortType: 'RECENT_DESC',
  sortOrder: 'DESC',
};

export const CreatorProfileContext = createContext();

export const CreatorProfileContextProvider = ({ children }) => {
  const [creatorProfileSettings, setCreatorProfileSettings] = useState(() => {
    try {
      return readEntitySettings(localStorage.getItem(CREATOR_PROFILE_SETTINGS_KEY), CREATOR_PROFILE_FIELDS);
    } catch (e) {
      console.error('Error parsing creator profile settings:', e);
      return {};
    }
  });

  useEffect(() => {
    writeEntitySettings(
      localStorage,
      CREATOR_PROFILE_SETTINGS_KEY,
      creatorProfileSettings,
      CREATOR_PROFILE_FIELDS,
    );
  }, [creatorProfileSettings]);

  const getCreatorSettings = (creatorId) => {
    return creatorProfileSettings[creatorId] || { ...DEFAULT_SETTINGS };
  };

  const updateCreatorSettings = (creatorId, settings) => {
    setCreatorProfileSettings(prev => ({
      ...prev,
      [creatorId]: {
        ...DEFAULT_SETTINGS,
        ...prev[creatorId],
        ...settings,
        touchedAt: Date.now(),
      },
    }));
  };

  const clearCreatorSettings = (creatorId) => {
    setCreatorProfileSettings(prev => {
      const next = { ...prev };
      delete next[creatorId];
      return next;
    });
  };

  return (
    <CreatorProfileContext.Provider
      value={{
        creatorProfileSettings,
        getCreatorSettings,
        updateCreatorSettings,
        clearCreatorSettings,
      }}
    >
      {children}
    </CreatorProfileContext.Provider>
  );
};

export const useCreatorProfileContext = () => {
  const context = useContext(CreatorProfileContext);
  if (!context) {
    throw new Error('useCreatorProfileContext must be used within CreatorProfileContextProvider');
  }
  return context;
};
