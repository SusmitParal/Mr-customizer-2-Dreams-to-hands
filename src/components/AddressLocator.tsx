import React, { useState, useCallback, useEffect } from 'react';
import { APIProvider, Map, AdvancedMarker, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'DEMO_KEY';

export const AddressLocator: React.FC<{ onLocationFound: (location: { lat: number; lng: number }) => void }> = ({ onLocationFound }) => {
    const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);

    return (
        <APIProvider apiKey={API_KEY}>
            <div style={{ height: '300px', width: '100%' }}>
                <Map 
                    defaultCenter={{ lat: 0, lng: 0 }} 
                    defaultZoom={2} 
                    mapId="DEMO_MAP_ID"
                    onClick={(ev) => {
                        if (!ev.detail.latLng) return;
                        const { lat, lng } = ev.detail.latLng;
                        setPosition({ lat, lng });
                        onLocationFound({ lat, lng });
                    }}
                >
                    {position && <AdvancedMarker position={position} />}
                </Map>
            </div>
        </APIProvider>
    );
};
