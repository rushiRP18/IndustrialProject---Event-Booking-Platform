import React, { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import axios from 'axios';
import { toast } from 'react-toastify';
import NavbarUser from '../components/NavbarUser'; // Adjust path as needed

const StaffDashboard = () => {
    const [scanResult, setScanResult] = useState('');
    const [validationMessage, setValidationMessage] = useState({ type: 'info', text: 'Ready to scan a ticket.' });
    const qrCodeRef = useRef(null);
    const token = localStorage.getItem('token');

    // --- Core Scanning Logic ---
    useEffect(() => {
        let html5QrcodeScanner;

        const onScanSuccess = (decodedText, decodedResult) => {
            if (decodedText) {
                setScanResult(decodedText);
                html5QrcodeScanner.pause(); // Pause camera after successful scan
                handleTicketValidation(decodedText);
            }
        };

        const onScanFailure = (error) => {
            // Ignore minor errors
        };

        // Initialize scanner only if it hasn't been set up
        if (!qrCodeRef.current) {
            html5QrcodeScanner = new Html5QrcodeScanner(
                "reader",
                { 
                    fps: 10, 
                    qrbox: { width: 250, height: 250 },
                    // CRITICAL FIX: Limit the size of the camera feed 
                    // This forces the video element to respect the dimensions
                    videoConstraints: {
                        width: 400, // Max internal width for the video element
                        height: 400,
                        facingMode: "environment" // Use back camera on mobile devices
                    }
                },
                false 
            );
            
            // Store the scanner instance in the ref
            qrCodeRef.current = html5QrcodeScanner;
            
            // Start the scanner
            html5QrcodeScanner.render(onScanSuccess, onScanFailure);
        } else {
            // If the component re-renders and scanner exists, use it
            html5QrcodeScanner = qrCodeRef.current;
        }


        return () => {
            // ROBUST CLEANUP: Check if the ref object exists AND has a stop method
            if (qrCodeRef.current && typeof qrCodeRef.current.stop === 'function') {
                // Check if the scanner is currently running (state 4 is stopped)
                if (qrCodeRef.current.getState() !== 4) { 
                    qrCodeRef.current.stop().catch(err => console.warn("Failed to stop scanner cleanly on unmount:", err));
                }
            }
        };
    }, [token]); // Added token to dependency array for safety

    // --- Backend Validation ---
    const handleTicketValidation = async (qrCodeData) => {
        // Extract the raw booking ID from the QR code data format: "BOOKING_ID:XXX"
        // (Assuming your QR code is formatted this way)
        const idMatch = qrCodeData.match(/BOOKING_ID:(\d+)/);
        const bookingId = idMatch ? idMatch[1] : null;

        if (!bookingId) {
            setValidationMessage({ type: 'error', text: 'REJECTED: Invalid QR Code Format.' });
            return;
        }
        
        setValidationMessage({ type: 'info', text: `Verifying Ticket ID: ${bookingId}...` });

        try {
            // Send the ID to the secure backend route
            const res = await axios.post('http://localhost:5000/api/staff/validate-ticket', 
                { bookingId: bookingId },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            // Success: APPROVAL
            setValidationMessage({ type: 'success', text: res.data.message });
            toast.success(res.data.message);

        } catch (err) {
            // Failure: REJECTION
            const msg = err.response?.data?.error || 'Validation Failed: Server error.';
            setValidationMessage({ type: 'error', text: msg });
            toast.error(msg);
        }
    };
    
    // --- Manual Reset ---
    const resetScanner = () => {
        setScanResult('');
        setValidationMessage({ type: 'info', text: 'Ready to scan the next ticket.' });
        // Resume camera access
        if (qrCodeRef.current) {
            qrCodeRef.current.render(
                (decodedText, decodedResult) => {
                    if (decodedText) {
                        setScanResult(decodedText);
                        qrCodeRef.current.pause();
                        handleTicketValidation(decodedText);
                    }
                }, 
                (error) => {}
            );
        }
    };

    return (
        // Added top padding (pt-24) to push content below the fixed Navbar
        <div className="staff-dashboard-container p-6 min-h-screen bg-gray-900 text-white pt-24"> 
            <NavbarUser />
            
            {/* Reduced max-width from xl to lg for better centering and size */}
            <div className="max-w-lg mx-auto bg-gray-800 p-8 rounded-xl shadow-2xl"> 
                
                {/* Fixed heading overlap and alignment */}
                {/* Adjusted margin to ensure it sits perfectly below the Navbar */}
                <h1 className="text-3xl font-extrabold text-center text-blue-400 mb-6"> 
                    Staff Scanner Dashboard
                </h1>

                {/* The size is now controlled by the initialization options (Step 1) 
                    Ensure max-width is still present for centering */}
                <div id="reader" className="w-full h-auto max-w-sm mx-auto border-4 border-gray-600 rounded-lg overflow-hidden mb-6">
                    {/* QR Code Scanner mounts here */}
                </div>

                <div 
                    className={`p-4 rounded-lg text-center font-bold transition-colors duration-500 
                        ${validationMessage.type === 'success' ? 'bg-green-600' : 
                          validationMessage.type === 'error' ? 'bg-red-600' : 'bg-blue-600'}`}
                >
                    {validationMessage.text}
                </div>
                
                {scanResult && (
                    <div className="mt-4 text-center">
                        <button
                            onClick={resetScanner}
                            className="mt-4 py-2 px-6 bg-yellow-500 hover:bg-yellow-600 text-gray-900 font-semibold rounded-lg transition"
                        >
                            Scan Next Ticket
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
export default StaffDashboard;