'use client';
import {createContext,useContext} from 'react';
import type {CrtInvalidation} from './crtInvalidation';
/** null for the independent original Drei reference, which still draws every frame. */
export const CrtInvalidationContext=createContext<CrtInvalidation|null>(null);
export function useCrtInvalidation(){return useContext(CrtInvalidationContext);}
