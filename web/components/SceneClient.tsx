'use client';
import dynamic from 'next/dynamic';
const Scene3D = dynamic(() => import('./Scene3D'), { ssr: false });
export default function SceneClient(props: { kind: 'service' | 'clinic'; accent: string; shift?: boolean }) { return <Scene3D {...props} />; }
