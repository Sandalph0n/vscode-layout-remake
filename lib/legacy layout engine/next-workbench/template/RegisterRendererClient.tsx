'use client';


import { PanelRenderer, registerRenderer, unRegisterRenderer } from '@/lib/next-workbench/src';


import { useEffect } from 'react'

const RegisterRendererClient = () => {
  useEffect(() => {
    const renderers: Record<string, PanelRenderer> = {
      
      // add any view here
    }

    const registrations = Object.entries(renderers).map(([key, renderer]) => ({
      key,
      owner: registerRenderer(key, renderer),
    }))

    return () => {
      for (const registration of registrations) {
        unRegisterRenderer(registration.key, registration.owner)
      }
    }
  }, [])

  return null
}


export default RegisterRendererClient
