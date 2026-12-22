export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      ip_daily: {
        Row: {
          calls: number;
          day: string;
          ip_hash: string;
        };
        ComputedFields: never;
        Insert: {
          calls?: number;
          day: string;
          ip_hash: string;
        };
        Update: {
          calls?: number;
          day?: string;
          ip_hash?: string;
        };
        Relationships: [];
      };
      sessions: {
        Row: {
          character_id: string;
          expires_at: string;
          feedback: Json | null;
          feedback_attempts: number;
          feedback_cost_usd: number;
          feedback_status: string;
          finished_at: string | null;
          id: string;
          interview: Json | null;
          scene: string | null;
          seconds: number;
          started_at: string;
          transcript: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          expires_at: string;
          feedback?: Json | null;
          feedback_attempts?: number;
          feedback_cost_usd?: number;
          feedback_status?: string;
          finished_at?: string | null;
          id?: string;
          interview?: Json | null;
          scene?: string | null;
          seconds: number;
          started_at?: string;
          transcript?: Json | null;
          user_id: string;
        };
        Update: {
          character_id?: string;
          expires_at?: string;
          feedback?: Json | null;
          feedback_attempts?: number;
          feedback_cost_usd?: number;
          feedback_status?: string;
          finished_at?: string | null;
          id?: string;
          interview?: Json | null;
          scene?: string | null;
          seconds?: number;
          started_at?: string;
          transcript?: Json | null;
          user_id?: string;
        };
        Relationships: [];
      };
      spend_daily: {
        Row: {
          day: string;
          free_usd: number;
          usd: number;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          free_usd?: number;
          usd?: number;
        };
        Update: {
          day?: string;
          free_usd?: number;
          usd?: number;
        };
        Relationships: [];
      };
      stripe_events: {
        Row: {
          id: string;
          received_at: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          received_at?: string;
          type: string;
        };
        Update: {
          id?: string;
          received_at?: string;
          type?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          current_period_end: string;
          plan: string;
          status: string;
          stripe_customer_id: string;
          stripe_subscription_id: string;
          trial_end: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          current_period_end: string;
          plan: string;
          status: string;
          stripe_customer_id: string;
          stripe_subscription_id: string;
          trial_end?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          current_period_end?: string;
          plan?: string;
          status?: string;
          stripe_customer_id?: string;
          stripe_subscription_id?: string;
          trial_end?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      usage_daily: {
        Row: {
          day: string;
          seconds: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          seconds?: number;
          user_id: string;
        };
        Update: {
          day?: string;
          seconds?: number;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_spend: { Args: { p_usd: number }; Returns: undefined };
      claim_call_feedback: {
        Args: { p_session: string; p_transcript: Json; p_user: string };
        Returns: {
          character_id: string;
          interview: Json;
          scene: string;
          transcript: Json;
        }[];
      };
      release_voice_call: {
        Args: {
          p_free?: boolean;
          p_ip_hash: string;
          p_seconds: number;
          p_usd: number;
          p_user: string;
        };
        Returns: undefined;
      };
      reserve_voice_call: {
        Args: {
          p_ceiling_usd: number;
          p_free_ceiling_usd?: number;
          p_ip_cap_calls: number;
          p_ip_hash: string;
          p_min_seconds: number;
          p_month_cap_seconds?: number;
          p_usd_per_second: number;
          p_user: string;
          p_user_cap_seconds: number;
          p_want_seconds: number;
        };
        Returns: {
          granted_seconds: number;
          reason: string;
          usd: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
