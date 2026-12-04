import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SSO() {
  const [searchParams] = useSearchParams();
  const [hasError, setHasError] = useState(false);
  const processedRef = useRef(false);
  const hubUrl = import.meta.env.VITE_HUB_URL?.trim() || "http://187.127.0.219:8080";

  useEffect(() => {
    const token = searchParams.get("token") || searchParams.get("ticket");

    if (!token) {
      setHasError(true);
      return;
    }

    if (processedRef.current) return;
    processedRef.current = true;

    supabase.functions
      .invoke("sso-validate", { body: { ticket: token } })
      .then(async ({ data, error }) => {
        if (error) throw error;

        if (!data?.valid || !data?.token_hash) {
          throw new Error("Falha na validação do SSO.");
        }

        const { error: otpError } = await supabase.auth.verifyOtp({
          token_hash: data.token_hash,
          type: "magiclink",
        });

        if (otpError) throw otpError;

        window.location.replace("/");
      })
      .catch(() => setHasError(true));
  }, [searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      {hasError ? (
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle>Link ou sessão SSO inválida</CardTitle>
            <CardDescription>
              Este link pode estar expirado ou não ser válido. Acesse o HelpDesk novamente pelo Hub para iniciar uma nova sessão.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <a href={hubUrl}>Voltar para o Hub</a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Autenticação SSO</CardTitle>
            <CardDescription>Validando sua sessão. Aguarde...</CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}