'use client';

import { useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {labProjects,labDirectoryEnabled} from '../ui/pipBoyLabDirectory';
import { usePipBoyStore, type PortfolioProject, type PipBoyStore } from '../store';

import {PORTFOLIO_SKILLS} from './pipBoySkillsData';

/**
 * Hook que carga los datos del portfolio desde las traducciones
 * y los inyecta en el store de Zustand
 * 
 * @example
 * // En el componente raíz del PipBoy
 * usePortfolioData();
 */
export function usePortfolioData() {
  const t = useTranslations(),locale=useLocale();
  const setProjects = usePipBoyStore((state: PipBoyStore) => state.setProjects);
  const setSkills = usePipBoyStore((state: PipBoyStore) => state.setSkills);
  
  useEffect(() => {
    // Cargar proyectos desde traducciones
    try {
      const projectsData = t.raw('projects.list') as any[];
      
      const projects: PortfolioProject[] = projectsData.map((project, index) => ({
        id: `project-${index}-${project.title.toLowerCase().replace(/\s+/g, '-')}`,
        title: project.title,
        description: project.description,
        technologies: project.technologies || [],
        sector: project.sector || '',
        client: project.client || '',
        location: project.location || '',
        context: project.context,
        englishCommunication: project.englishCommunication || false,
      }));
      
      setProjects(labDirectoryEnabled(typeof window==='undefined'?'':window.location.search)?[...projects,...labProjects(locale)]:projects);
    } catch (error) {
      console.warn('[usePortfolioData] Error loading projects:', error);
    }
    
    // Cargar skills (estáticas por ahora)
    setSkills(PORTFOLIO_SKILLS);
    
  }, [t, locale, setProjects, setSkills]);
}

/**
 * Hook para obtener los datos del perfil desde traducciones
 * Retorna datos estructurados para el tab STATS
 */
export function useProfileData() {
  const t = useTranslations();
  
  return {
    name: t('hero.name'),
    title: t('hero.title'),
    about: t('profile.about.description'),
    employment: {
      position: t('profile.employment.position'),
      company: t('profile.employment.company'),
      period: t('profile.employment.period'),
      description: t('profile.employment.description'),
    },
    education: {
      title: t('education.title'),
      institution: t('education.institution'),
      period: t('education.period'),
      focus: t('education.focus'),
    },
  };
}

/**
 * Hook para obtener los datos del tab DATA (Blog, Educación, Contacto)
 */
export function useDataTabContent() {
  const t = useTranslations();
  
  return {
    education: {
      title: t('education.title'),
      institution: t('education.institution'),
      period: t('education.period'),
      focus: t('education.focus'),
    },
    blog: {
      title: t('blog.title'),
      description: t('blog.description'),
    },
    contact: {
      title: t('profile.contact.title'),
    },
    languages: {
      title: t('profile.languages.title'),
      spanish: { name: t('profile.languages.spanish'), level: t('profile.languages.native') },
      english: { name: t('profile.languages.english'), level: t('profile.languages.advanced') },
    },
  };
}
