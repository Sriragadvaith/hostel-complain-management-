import './globals.css';import type {Metadata} from 'next';import {Plus_Jakarta_Sans,JetBrains_Mono} from 'next/font/google';
const sans=Plus_Jakarta_Sans({subsets:['latin'],variable:'--font-sans',display:'swap'});
const mono=JetBrains_Mono({subsets:['latin'],variable:'--font-mono',display:'swap'});
export const metadata:Metadata={title:'HostelMind AI | From Complaint to Confirmed Resolution',description:'Autonomous hostel maintenance with human-confirmed outcomes'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} ${mono.variable}`}><body>{children}</body></html>}