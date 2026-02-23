import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { Lock } from "lucide-react";
import { useLocation } from "wouter";

interface LoginWallProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerReason?: string;
}

export function LoginWall({ open, onOpenChange, triggerReason }: LoginWallProps) {
  const [, setLocation] = useLocation();

  const handleLogin = () => {
    onOpenChange(false);
    setLocation('/login');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white border border-gray-200 rounded-xl sm:max-w-md">
        <DialogHeader className="flex flex-col items-center text-center space-y-4">
          <div className="h-16 w-16 rounded-xl bg-[#1A2B47]/10 flex items-center justify-center mb-2">
            <Lock className="h-8 w-8 text-[#1A2B47]" />
          </div>
          <DialogTitle className="text-2xl font-sans text-[#1A2B47] font-bold">
            Access Restricted
          </DialogTitle>
          <DialogDescription className="text-gray-500 text-lg">
            {triggerReason || "You've reached the guest limit."}
          </DialogDescription>
        </DialogHeader>
        
        <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-center my-4">
          <p className="font-medium text-[#1A2B47]">
            Aage badhne ke liye login karein aur <span className="text-[#C5A059] font-bold">20 AK Bonus Credits</span> payein.
          </p>
        </div>

        <DialogFooter className="flex-col sm:flex-col gap-3 w-full">
          <Button 
            data-testid="button-login-wall-cta"
            className="w-full bg-[#1A2B47] hover:bg-[#152339] rounded-xl h-12 text-lg text-white font-semibold"
            onClick={handleLogin}
          >
            Login & Claim Credits
          </Button>
          <Button 
            variant="ghost" 
            onClick={() => onOpenChange(false)}
            className="text-gray-500"
          >
            Maybe Later
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
