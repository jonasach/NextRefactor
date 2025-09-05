import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import workspaceImage from '@assets/generated_images/Professional_PLM_workspace_scene_b17b0804.png';
import arenaLogo from '@assets/image_1757073133427.png';

export default function ArenaLogin() {
  const [, setLocation] = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const { arenaLogin } = useArena();
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    workspaceId: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      await arenaLogin(formData);
      // Small delay to ensure Arena context state updates before navigation
      setTimeout(() => {
        setLocation('/dashboard');
      }, 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-4 lg:p-8">
        <div className="w-full max-w-md space-y-6">
          {/* Arena Logo */}
          <div className="flex justify-center">
            <img
              src={arenaLogo}
              alt="Arena PLM"
              className="h-12 w-auto"
            />
          </div>
          
          <Card className="w-full">
            <CardHeader className="space-y-1">
              <CardTitle className="text-2xl font-bold text-center">
                Arena PLM Login
              </CardTitle>
              <CardDescription className="text-center">
                Sign in to access your Arena PLM workspace
              </CardDescription>
            </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="your.email@company.com"
                  required
                  disabled={isLoading}
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  required
                  disabled={isLoading}
                  data-testid="input-password"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="workspaceId">Workspace ID</Label>
                <Input
                  id="workspaceId"
                  name="workspaceId"
                  type="text"
                  value={formData.workspaceId}
                  onChange={handleInputChange}
                  placeholder="Your Arena workspace ID"
                  required
                  disabled={isLoading}
                  data-testid="input-workspace-id"
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
                data-testid="button-login"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm text-muted-foreground">
              <p>Need help accessing Arena PLM?</p>
              <p className="mt-1">Contact your system administrator</p>
            </div>
          </CardContent>
          </Card>
        </div>
      </div>

      {/* Right side - Image */}
      <div className="hidden lg:flex flex-1 relative">
        <img
          src={workspaceImage}
          alt="Professional PLM workspace"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-purple-600/20" />
        <div className="relative z-10 flex flex-col justify-end p-8 text-white">
          <div className="space-y-2">
            <h2 className="text-3xl font-bold">
              Product Lifecycle Management
            </h2>
            <p className="text-lg opacity-90">
              Streamline your product development with Arena PLM
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}