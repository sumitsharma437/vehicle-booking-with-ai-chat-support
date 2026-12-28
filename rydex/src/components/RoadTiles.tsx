import { TileLayer } from "react-leaflet";

export default function RoadTiles() {
    return <TileLayer
        url="/api/map/tiles/{z}/{x}/{y}"
        maxNativeZoom={20}
        attribution='&copy; <a href="https://www.geoapify.com/">Geoapify</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    />;
}
